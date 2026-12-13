package com.example.bookingcore.booking;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.bookingcore.common.BadRequestException;
import com.example.bookingcore.common.ConflictException;
import com.example.bookingcore.common.NotFoundException;
import com.example.bookingcore.flight.Flight;
import com.example.bookingcore.flight.FlightRepository;
import com.example.bookingcore.user.User;
import com.example.bookingcore.user.UserRepository;

@Service
public class BookingService {

    private static final String PNR_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final SecureRandom random = new SecureRandom();
    private final BookingRepository bookings;
    private final FlightRepository flights;
    private final UserRepository users;

    public BookingService(BookingRepository bookings, FlightRepository flights, UserRepository users) {
        this.bookings = bookings;
        this.flights = flights;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public BookingDto getByPnr(String pnr, Long userId) {
        return bookings.findByPnrAndUserId(pnr.toUpperCase(), userId)
                .map(BookingDto::from)
                .orElseThrow(() -> new NotFoundException("Booking not found"));
    }

    @Transactional
    public BookingDto create(CreateBookingRequest request, Long userId) {
        return create(request, userId, null);
    }

    @Transactional
    public BookingDto create(CreateBookingRequest request, Long userId, String idempotencyKey) {
        String key = idempotencyKey == null || idempotencyKey.isBlank()
                ? null
                : idempotencyKey.trim();
        if (key != null && key.length() > 128) {
            throw new BadRequestException("Idempotency-Key must be at most 128 characters");
        }

        User user = (key == null ? users.findById(userId) : users.findByIdForUpdate(userId))
                .orElseThrow(() -> new NotFoundException("User not found"));

        if (key != null) {
            var existing = bookings.findByUserIdAndIdempotencyKey(userId, key);
            if (existing.isPresent()) return BookingDto.from(existing.get());
        }

        Flight flight = flights.findByFlightId(request.flightId())
                .orElseThrow(() -> new NotFoundException("Flight not found"));

        if (flight.getDeparture().isBefore(LocalDateTime.now())) {
            throw new BadRequestException("Flight has already departed");
        }

        int count = request.passengers().size();
        if (flight.getSeatsLeft() < count) {
            throw new ConflictException(
                    "Only " + flight.getSeatsLeft() + " seat(s) left on this flight");
        }

        flight.reserveSeats(count);

        Booking booking = new Booking(
                generatePnr(),
                BookingStatus.PENDING_PAYMENT,
                request.contactEmail().trim().toLowerCase(),
                flight,
                user,
                flight.getPriceInr() * count,
                0,
                key);
        request.passengers().forEach(p -> booking.addPassenger(p.fullName().trim()));

        bookings.save(booking);
        return BookingDto.from(booking);
    }

    @Transactional(readOnly = true)
    public List<BookingDto> listMine(Long userId) {
        return bookings.findByUserIdOrderByIdDesc(userId).stream()
                .map(BookingDto::from)
                .toList();
    }

    private String generatePnr() {
        String pnr;
        do {
            StringBuilder sb = new StringBuilder(6);
            for (int i = 0; i < 6; i++) {
                sb.append(PNR_CHARS.charAt(random.nextInt(PNR_CHARS.length())));
            }
            pnr = sb.toString();
        } while (bookings.existsByPnr(pnr));
        return pnr;
    }
}
