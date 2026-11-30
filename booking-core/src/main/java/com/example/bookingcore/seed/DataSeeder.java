package com.example.bookingcore.seed;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Random;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.example.bookingcore.booking.Booking;
import com.example.bookingcore.booking.BookingRepository;
import com.example.bookingcore.booking.BookingStatus;
import com.example.bookingcore.common.Airports;
import com.example.bookingcore.farerule.FareRule;
import com.example.bookingcore.farerule.FareRuleRepository;
import com.example.bookingcore.flight.Flight;
import com.example.bookingcore.flight.FlightRepository;
import com.example.bookingcore.payment.Payment;
import com.example.bookingcore.payment.PaymentRepository;
import com.example.bookingcore.payment.PaymentType;
import com.example.bookingcore.user.Role;
import com.example.bookingcore.user.User;
import com.example.bookingcore.user.UserRepository;


/** Runs once at startup and fills the database with demo data (safe to re-run). */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final int DAYS_AHEAD = 30;

    private record Slot(String airline, String number, int hour, int minute) {}

    private static final List<Slot> SLOTS = List.of(
            new Slot("Air India", "AI101", 6, 15),
            new Slot("IndiGo", "6E202", 9, 40),
            new Slot("Vistara", "UK303", 14, 5),
            new Slot("IndiGo", "6E404", 19, 30));

    private final FlightRepository flights;
    private final BookingRepository bookings;
    private final FareRuleRepository fareRules;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final PaymentRepository payments;

    public DataSeeder(FlightRepository flights, BookingRepository bookings,
                      FareRuleRepository fareRules, UserRepository users,
                      PasswordEncoder passwordEncoder, PaymentRepository payments) {
        this.flights = flights;
        this.bookings = bookings;
        this.fareRules = fareRules;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.payments = payments;
    }

    @Override
    public void run(String... args) {
        seedFareRules();
        seedUsers();
        seedFlights();
        seedBookings();
    }

    private void seedUsers() {
        if (users.count() > 0) return;
        // DEMO ONLY: remove these before deploying anywhere real.
        users.save(new User("ravi@example.com", passwordEncoder.encode("Passw0rd!"), "Ravi Kumar", Role.CUSTOMER));
        users.save(new User("anita@example.com", passwordEncoder.encode("Passw0rd!"), "Anita Rao", Role.CUSTOMER));
    }

    private void seedBookings() {
        if (bookings.count() > 0) return;
        User ravi = users.findByEmail("ravi@example.com").orElseThrow();
        User anita = users.findByEmail("anita@example.com").orElseThrow();
        createSample("ABC123", BookingStatus.CONFIRMED, ravi, "6E202", "DEL", "BOM", 7);
        createSample("XYZ789", BookingStatus.CANCELLED, anita, "AI101", "BLR", "DEL", 5);
    }

    private void createSample(String pnr, BookingStatus status, User user, String flightNo,
                              String origin, String destination, int daysAhead) {
        LocalDate day = LocalDate.now().plusDays(daysAhead);
        Flight flight = flights
                .findByFlightId(flightNo + "-" + origin + "-" + destination + "-" + day)
                .orElseThrow();
        int price = flight.getPriceInr();

        // Every sample was paid for. A "cancelled" one is paid, then cancelled with a refund.
        Booking booking = new Booking(pnr, BookingStatus.CONFIRMED, user.getEmail(), flight, user, price, price);
        booking.addPassenger(user.getFullName());
        int refund = 0;
        if (status == BookingStatus.CANCELLED) {
            refund = Math.max(0, price - 1000);
            booking.cancel(refund);
        }
        bookings.save(booking);

        payments.save(Payment.succeeded(booking, PaymentType.CHARGE, price, "ch_seed_" + pnr));
        if (refund > 0) {
            payments.save(Payment.succeeded(booking, PaymentType.REFUND, refund, "re_seed_" + pnr));
        }
    }

    private void seedFlights() {
        LocalDate today = LocalDate.now();
        for (int i = 0; i < DAYS_AHEAD; i++) {
            LocalDate day = today.plusDays(i);
            // Skip days that already have flights, so restarting tops up new days only.
            if (flights.existsByDepartureBetween(day.atStartOfDay(), day.plusDays(1).atStartOfDay())) {
                continue;
            }
            List<Flight> batch = new ArrayList<>();
            for (String origin : Airports.CODES.keySet()) {
                for (String destination : Airports.CODES.keySet()) {
                    if (origin.equals(destination)) continue;
                    for (Slot s : SLOTS) {
                        Random rnd = new Random(Objects.hash(origin, destination, day.toString(), s.number()));
                        LocalDateTime departure = day.atTime(s.hour(), s.minute());
                        LocalDateTime arrival = departure.plusMinutes(110 + rnd.nextInt(70));
                        batch.add(new Flight(
                                s.number() + "-" + origin + "-" + destination + "-" + day,
                                s.number(), s.airline(), origin, destination, departure, arrival,
                                rnd.nextBoolean() ? "SAVER" : "FLEX",
                                3000 + rnd.nextInt(5000), 1 + rnd.nextInt(9)));
                    }
                }
            }
            flights.saveAll(batch);
        }
    }

    private void seedFareRules() {
        if (fareRules.count() > 0) return;
        fareRules.saveAll(List.of(
                new FareRule("SAVER",
                        "Allowed up to 24h before departure. Fee INR 3000 plus any fare difference.",
                        3500, 4,
                        "15 kg check-in, 7 kg cabin."),
                new FareRule("FLEX",
                        "Free changes up to 2h before departure. Fare difference applies.",
                        1000, 2,
                        "25 kg check-in, 7 kg cabin.")));
    }
}