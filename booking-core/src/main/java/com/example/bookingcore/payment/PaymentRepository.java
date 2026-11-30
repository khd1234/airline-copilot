package com.example.bookingcore.payment;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    Optional<Payment> findFirstByBookingIdAndTypeAndStatus(
            Long bookingId, PaymentType type, PaymentStatus status);
}