package com.example.bookingcore.booking;

import java.time.Duration;
import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.bookingcore.common.BadRequestException;
import com.example.bookingcore.common.ConflictException;
import com.example.bookingcore.common.NotFoundException;
import com.example.bookingcore.farerule.FareRule;
import com.example.bookingcore.farerule.FareRuleRepository;
import com.example.bookingcore.flight.Flight;
import com.example.bookingcore.payment.Payment;
import com.example.bookingcore.payment.PaymentGateway;
import com.example.bookingcore.payment.PaymentRepository;
import com.example.bookingcore.payment.PaymentStatus;
import com.example.bookingcore.payment.PaymentType;

@Service
public class CancellationService {

    private final BookingRepository bookings;
    private final FareRuleRepository fareRules;
    private final PaymentRepository payments;
    private final PaymentGateway gateway;

    public CancellationService(BookingRepository bookings, FareRuleRepository fareRules,
                               PaymentRepository payments, PaymentGateway gateway) {
        this.bookings = bookings;
        this.fareRules = fareRules;
        this.payments = payments;
        this.gateway = gateway;
    }

    /** What would happen if you cancelled now. Changes nothing. */
    @Transactional(readOnly = true)
    public CancellationDto quote(String pnr, Long userId) {
        Booking booking = bookings.findByPnrAndUserId(pnr.toUpperCase(), userId)
                .orElseThrow(() -> new NotFoundException("Booking not found"));
        return calculate(booking);
    }

    @Transactional
    public CancellationDto cancel(String pnr, Long userId) {
        Booking booking = bookings.findForUpdate(pnr.toUpperCase(), userId)
                .orElseThrow(() -> new NotFoundException("Booking not found"));

        CancellationDto quote = calculate(booking);   // also checks the booking can be cancelled

        // Give the seats back.
        Flight flight = booking.getFlight();
        flight.releaseSeats(booking.getPassengers().size());

        // Refund through the gateway and record it in the ledger.
        if (quote.refundInr() > 0) {
            Payment charge = payments
                    .findFirstByBookingIdAndTypeAndStatus(
                            booking.getId(), PaymentType.CHARGE, PaymentStatus.SUCCEEDED)
                    .orElseThrow(() -> new IllegalStateException("Paid booking has no charge record"));
            PaymentGateway.GatewayResult refund =
                    gateway.refund(charge.getGatewayRef(), quote.refundInr());
            payments.save(Payment.succeeded(
                    booking, PaymentType.REFUND, quote.refundInr(), refund.reference()));
        }

        booking.cancel(quote.refundInr());
        return new CancellationDto(booking.getPnr(), booking.getStatus().name(),
                quote.refundInr(), quote.cancellationFeeInr(), quote.explanation());
    }

    // The ONE place refund rules live. Quote and cancel both use it.
    private CancellationDto calculate(Booking booking) {
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new ConflictException("Booking is already cancelled");
        }
        Flight flight = booking.getFlight();
        LocalDateTime now = LocalDateTime.now();
        if (flight.getDeparture().isBefore(now)) {
            throw new BadRequestException("Flight has already departed");
        }

        String pnr = booking.getPnr();
        String status = booking.getStatus().name();

        if (booking.getStatus() == BookingStatus.PENDING_PAYMENT) {
            return new CancellationDto(pnr, status, 0, 0,
                    "Nothing was paid yet, so there is nothing to refund.");
        }

        FareRule rule = fareRules.findById(flight.getFareType())
                .orElseThrow(() -> new NotFoundException("Fare rules not found"));
        int paid = booking.getTotalPaidInr();
        long minutesLeft = Duration.between(now, flight.getDeparture()).toMinutes();

        if (minutesLeft < rule.getNoRefundWithinHours() * 60L) {
            return new CancellationDto(pnr, status, 0, paid,
                    "No refund: less than " + rule.getNoRefundWithinHours()
                            + " hours to departure on a " + rule.getFareType() + " fare.");
        }

        int fee = Math.min(rule.getCancellationFeeInr(), paid);
        int refund = paid - fee;
        return new CancellationDto(pnr, status, refund, fee,
                "Refund of INR " + refund + " after a cancellation fee of INR " + fee
                        + " (" + rule.getFareType() + " fare).");
    }
}