package com.example.bookingcore.payment;

import java.time.LocalDateTime;

import com.example.bookingcore.booking.Booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "payments")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id")
    private Booking booking;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PaymentType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PaymentStatus status;

    private int amountInr;
    private String gatewayRef;      // the gateway's id for this charge or refund
    private String failureReason;   // only set when status is FAILED
    private LocalDateTime createdAt;

    protected Payment() {}

    private Payment(Booking booking, PaymentType type, PaymentStatus status,
                    int amountInr, String gatewayRef, String failureReason) {
        this.booking = booking;
        this.type = type;
        this.status = status;
        this.amountInr = amountInr;
        this.gatewayRef = gatewayRef;
        this.failureReason = failureReason;
        this.createdAt = LocalDateTime.now();
    }

    public static Payment succeeded(Booking booking, PaymentType type, int amountInr, String gatewayRef) {
        return new Payment(booking, type, PaymentStatus.SUCCEEDED, amountInr, gatewayRef, null);
    }

    public static Payment failed(Booking booking, PaymentType type, int amountInr, String failureReason) {
        return new Payment(booking, type, PaymentStatus.FAILED, amountInr, null, failureReason);
    }

    public Long getId() { return id; }
    public PaymentType getType() { return type; }
    public PaymentStatus getStatus() { return status; }
    public int getAmountInr() { return amountInr; }
    public String getGatewayRef() { return gatewayRef; }
    public String getFailureReason() { return failureReason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}