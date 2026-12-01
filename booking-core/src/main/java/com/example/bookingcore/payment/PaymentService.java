package com.example.bookingcore.payment;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.bookingcore.booking.Booking;
import com.example.bookingcore.booking.BookingDto;
import com.example.bookingcore.booking.BookingRepository;
import com.example.bookingcore.booking.BookingStatus;
import com.example.bookingcore.common.BadRequestException;
import com.example.bookingcore.common.ConflictException;
import com.example.bookingcore.common.NotFoundException;

@Service
public class PaymentService {

    /** Either a confirmed booking, or the reason the payment was declined. */
    public record PaymentResult(BookingDto booking, String declineReason) {
        public boolean declined() {
            return declineReason != null;
        }
    }

    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final PaymentGateway gateway;

    public PaymentService(BookingRepository bookings, PaymentRepository payments,
                          PaymentGateway gateway) {
        this.bookings = bookings;
        this.payments = payments;
        this.gateway = gateway;
    }

    @Transactional
    public PaymentResult pay(String pnr, Long userId, String paymentToken) {
        // Locks the booking row until this transaction ends.
        Booking booking = bookings.findForUpdate(pnr.toUpperCase(), userId)
                .orElseThrow(() -> new NotFoundException("Booking not found"));

        if (booking.getStatus() != BookingStatus.PENDING_PAYMENT) {
            throw new ConflictException(
                    "Booking is " + booking.getStatus() + ", not awaiting payment");
        }
        if (booking.getFlight().getDeparture().isBefore(LocalDateTime.now())) {
            throw new BadRequestException("Flight has already departed");
        }

        int amount = booking.getTotalPriceInr();
        PaymentGateway.GatewayResult result = gateway.charge(paymentToken, amount);

        if (!result.success()) {
            // Record the failed attempt, and RETURN (don't throw). A thrown exception would
            // roll back this transaction and erase the record we just saved.
            payments.save(Payment.failed(booking, PaymentType.CHARGE, amount, result.failureReason()));
            return new PaymentResult(null, result.failureReason());
        }

        payments.save(Payment.succeeded(booking, PaymentType.CHARGE, amount, result.reference()));
        booking.confirmPayment(amount);   // saved automatically at commit (dirty checking)
        return new PaymentResult(BookingDto.from(booking), null);
    }

    @Transactional(readOnly = true)
    public List<PaymentDto> getPaymentsForBooking(String pnr, Long userId) {
        Booking booking = bookings.findByPnrAndUserId(pnr.toUpperCase(), userId)
            .orElseThrow(() -> new NotFoundException("Booking not found"));
        
            return payments.findByBookingIdOrderByCreatedAtAsc(booking.getId())
                .stream()
                .map(PaymentDto::from)
                .toList();
    }
}