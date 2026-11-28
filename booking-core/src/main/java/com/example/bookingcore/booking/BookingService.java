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

    @Transactional(readOnly = true)
    public List<BookingDto> getByUserId(Long userId) {
        return bookings.findByUserId(userId)
                .stream()
                .map(BookingDto::from)
                .toList();
    }

    @Transactional
    public BookingDto create(CreateBookingRequest request, Long userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));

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
                0);
        request.passengers().forEach(p -> booking.addPassenger(p.fullName().trim()));

        bookings.save(booking);
        return BookingDto.from(booking);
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