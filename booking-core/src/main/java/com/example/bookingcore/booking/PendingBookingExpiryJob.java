package com.example.bookingcore.booking;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.example.bookingcore.flight.Flight;

@Component
public class PendingBookingExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(PendingBookingExpiryJob.class);
    private static final int EXPIRY_MINUTES = 15;

    private final BookingRepository bookings;

    public PendingBookingExpiryJob(BookingRepository bookings) {
        this.bookings = bookings;
    }

    @Scheduled(fixedDelay = 60_000)
    @Transactional
    public void expireUnpaidBookings() {
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(EXPIRY_MINUTES);
        List<Booking> expired = bookings.findPendingPaymentBeforeForUpdate(
                BookingStatus.PENDING_PAYMENT, cutoff);

        for (Booking booking : expired) {
            Flight flight = booking.getFlight();
            flight.releaseSeats(booking.getPassengers().size());
            booking.cancel(0);
            log.info("Expired unpaid booking {} and released {} seat(s)",
                    booking.getPnr(), booking.getPassengers().size());
        }
    }
}
