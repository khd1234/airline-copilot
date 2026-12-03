package com.example.bookingcore.pending;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.bookingcore.audit.AuditService;
import com.example.bookingcore.booking.BookingDto;
import com.example.bookingcore.booking.BookingService;
import com.example.bookingcore.booking.CancellationDto;
import com.example.bookingcore.booking.CancellationService;
import com.example.bookingcore.booking.CreateBookingRequest;
import com.example.bookingcore.common.BadRequestException;
import com.example.bookingcore.common.ConflictException;
import com.example.bookingcore.common.NotFoundException;
import com.example.bookingcore.flight.Flight;
import com.example.bookingcore.flight.FlightRepository;
import com.example.bookingcore.payment.PaymentService;
import com.example.bookingcore.user.UserRepository;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

@Service
public class PendingActionService {

    private static final int VALID_MINUTES = 10;
    private static final String ENTITY = "PENDING_ACTION";

    private final PendingActionRepository actions;
    private final UserRepository users;
    private final FlightRepository flights;
    private final BookingService bookingService;
    private final PaymentService paymentService;
    private final CancellationService cancellationService;
    private final AuditService audit;
    private final ObjectMapper mapper;

    public PendingActionService(PendingActionRepository actions, UserRepository users,
                                FlightRepository flights, BookingService bookingService,
                                PaymentService paymentService,
                                CancellationService cancellationService,
                                AuditService audit, ObjectMapper mapper) {
        this.actions = actions;
        this.users = users;
        this.flights = flights;
        this.bookingService = bookingService;
        this.paymentService = paymentService;
        this.cancellationService = cancellationService;
        this.audit = audit;
        this.mapper = mapper;
    }

    // ---------- propose (changes nothing except the proposal itself) ----------

    @Transactional
    public PendingActionDto proposeBook(CreateBookingRequest req, Long userId,
                                        String idempotencyKey, String source) {
        PendingAction existing = findByKey(userId, idempotencyKey);
        if (existing != null) return PendingActionDto.from(existing);   // replay: same answer

        Flight flight = flights.findByFlightId(req.flightId())
                .orElseThrow(() -> new NotFoundException("Flight not found"));
        if (flight.getDeparture().isBefore(LocalDateTime.now())) {
            throw new BadRequestException("Flight has already departed");
        }

        int price = priceFor(flight, req.passengers().size());
        String summary = "Book " + flight.getFlightNo() + " " + flight.getOrigin() + " to "
                + flight.getDestination() + " departing " + flight.getDeparture()
                + " for " + req.passengers().size() + " passenger(s), "
                + flight.getFareType() + " fare. Total INR " + price + ".";

        PendingAction action = new PendingAction(users.getReferenceById(userId),
                PendingActionType.BOOK, toJson(req), summary, price,
                idempotencyKey, source, VALID_MINUTES);
        actions.save(action);
        audit.record(userId, source, "ACTION_PROPOSED", ENTITY, action.getId().toString(), summary);
        return PendingActionDto.from(action);
    }

    @Transactional
    public PendingActionDto proposeCancel(String pnr, Long userId,
                                          String idempotencyKey, String source) {
        PendingAction existing = findByKey(userId, idempotencyKey);
        if (existing != null) return PendingActionDto.from(existing);

        // Throws 404 / 409 / 400 early if this booking can't be cancelled.
        CancellationDto quote = cancellationService.quote(pnr, userId);
        BookingDto booking = bookingService.getByPnr(pnr, userId);

        String summary = "Cancel booking " + booking.pnr() + " (" + booking.flightNo() + " "
                + booking.origin() + " to " + booking.destination() + "). " + quote.explanation();

        PendingAction action = new PendingAction(users.getReferenceById(userId),
                PendingActionType.CANCEL, toJson(Map.of("pnr", booking.pnr())), summary,
                quote.refundInr(), idempotencyKey, source, VALID_MINUTES);
        actions.save(action);
        audit.record(userId, source, "ACTION_PROPOSED", ENTITY, action.getId().toString(), summary);
        return PendingActionDto.from(action);
    }

    // ---------- read ----------

    @Transactional(readOnly = true)
    public PendingActionDto get(UUID id, Long userId) {
        return PendingActionDto.from(actions.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new NotFoundException("Pending action not found")));
    }

    @Transactional(readOnly = true)
    public List<PendingActionDto> list(Long userId, PendingActionStatus status) {
        List<PendingAction> found = status == null
                ? actions.findByUserIdOrderByCreatedAtDesc(userId)
                : actions.findByUserIdAndStatusOrderByCreatedAtDesc(userId, status);
        return found.stream().map(PendingActionDto::from).toList();
    }

    // ---------- approve / reject ----------

    @Transactional
    public PendingActionDto approve(UUID id, Long userId, String paymentToken) {
        // Locks the row: two simultaneous approvals can't both execute.
        PendingAction action = actions.findForUpdate(id, userId)
                .orElseThrow(() -> new NotFoundException("Pending action not found"));

        if (action.getStatus() == PendingActionStatus.APPROVED) {
            return PendingActionDto.from(action);   // idempotent replay: no second booking
        }
        if (action.getStatus() != PendingActionStatus.PENDING) {
            throw new ConflictException("Action is already " + action.getStatus());
        }
        if (LocalDateTime.now().isAfter(action.getExpiresAt())) {
            action.markExpired();
            audit.record(userId, "user", "ACTION_EXPIRED", ENTITY, id.toString(), action.getSummary());
            return PendingActionDto.from(action);
        }

        return action.getType() == PendingActionType.BOOK
                ? executeBook(action, userId, paymentToken)
                : executeCancel(action, userId);
    }

    @Transactional
    public PendingActionDto reject(UUID id, Long userId) {
        PendingAction action = actions.findForUpdate(id, userId)
                .orElseThrow(() -> new NotFoundException("Pending action not found"));

        if (action.getStatus() == PendingActionStatus.REJECTED) {
            return PendingActionDto.from(action);   // idempotent
        }
        if (action.getStatus() != PendingActionStatus.PENDING) {
            throw new ConflictException("Action is already " + action.getStatus());
        }
        action.markRejected();
        audit.record(userId, "user", "ACTION_REJECTED", ENTITY, id.toString(), action.getSummary());
        return PendingActionDto.from(action);
    }

    // ---------- execution (runs inside approve's transaction) ----------

    private PendingActionDto executeBook(PendingAction action, Long userId, String paymentToken) {
        if (paymentToken == null || paymentToken.isBlank()) {
            throw new BadRequestException("payment_token is required to approve a booking");
        }
        CreateBookingRequest req = fromJson(action.getPayload(), CreateBookingRequest.class);

        // Re-check the price. This is the whole point of approval-time validation.
        Flight flight = flights.findByFlightId(req.flightId())
                .orElseThrow(() -> new NotFoundException("Flight not found"));
        int current = priceFor(flight, req.passengers().size());
        if (current != action.getQuotedAmountInr()) {
            action.markStale("Price changed from INR " + action.getQuotedAmountInr()
                    + " to INR " + current + ". Please review a new proposal.");
            audit.record(userId, "user", "ACTION_STALE", ENTITY,
                    action.getId().toString(), action.getFailureReason());
            return PendingActionDto.from(action);
        }

        BookingDto booking = bookingService.create(req, userId);
        PaymentService.PaymentResult payment =
                paymentService.pay(booking.pnr(), userId, paymentToken);

        if (payment.declined()) {
            // Don't leave an unpaid booking holding seats: cancel it (refund is 0).
            cancellationService.cancel(booking.pnr(), userId);
            action.markFailed("Payment declined: " + payment.declineReason());
            audit.record(userId, "user", "ACTION_FAILED", ENTITY,
                    action.getId().toString(), action.getFailureReason());
            return PendingActionDto.from(action);
        }

        action.markApproved(booking.pnr());
        audit.record(userId, "user", "ACTION_APPROVED", ENTITY, action.getId().toString(),
                "Booked " + booking.pnr() + ", paid INR " + action.getQuotedAmountInr());
        return PendingActionDto.from(action);
    }

    private PendingActionDto executeCancel(PendingAction action, Long userId) {
        String pnr = fromJson(action.getPayload(), Map.class).get("pnr").toString();

        CancellationDto current = cancellationService.quote(pnr, userId);
        if (current.refundInr() != action.getQuotedAmountInr()) {
            action.markStale("Refund changed from INR " + action.getQuotedAmountInr()
                    + " to INR " + current.refundInr() + ". Please review a new proposal.");
            audit.record(userId, "user", "ACTION_STALE", ENTITY,
                    action.getId().toString(), action.getFailureReason());
            return PendingActionDto.from(action);
        }

        cancellationService.cancel(pnr, userId);
        action.markApproved(pnr);
        audit.record(userId, "user", "ACTION_APPROVED", ENTITY, action.getId().toString(),
                "Cancelled " + pnr + ", refund INR " + current.refundInr());
        return PendingActionDto.from(action);
    }

    // ---------- helpers ----------

    private PendingAction findByKey(Long userId, String key) {
        if (key == null || key.isBlank()) return null;
        return actions.findByUserIdAndIdempotencyKey(userId, key).orElse(null);
    }

    // IMPORTANT: use the same price rule as BookingService.create (see Troubleshooting).
    private static int priceFor(Flight flight, int passengerCount) {
        return flight.getPriceInr() * passengerCount;
    }

    private String toJson(Object value) {
        try {
            return mapper.writeValueAsString(value);
        } catch (JacksonException e) {
            throw new IllegalStateException("Could not save action payload", e);
        }
    }

    private <T> T fromJson(String json, Class<T> type) {
        try {
            return mapper.readValue(json, type);
        } catch (JacksonException e) {
            throw new IllegalStateException("Could not read action payload", e);
        }
    }
}