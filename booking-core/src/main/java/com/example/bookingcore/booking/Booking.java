package com.example.bookingcore.booking;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import com.example.bookingcore.flight.Flight;
import com.example.bookingcore.user.User;

import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "bookings", uniqueConstraints =
        @UniqueConstraint(name = "uk_booking_user_idempotency", columnNames = {"user_id", "idempotency_key"}))
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String pnr;

    @Enumerated(EnumType.STRING)   // stored as text, e.g. 'CONFIRMED'
    @Column(nullable = false)
    private BookingStatus status;

    @Column(nullable = false)
    private String contactEmail;

    // Many bookings -> one flight. The FK column is named flight_pk to avoid
    // confusion with flights.flight_id (the human-readable code).
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "flight_pk")
    private Flight flight;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "idempotency_key", length = 128)
    private String idempotencyKey;

    private int totalPriceInr;
    private int totalPaidInr;
    private LocalDateTime createdAt;
    private int refundedInr;
    private LocalDateTime cancelledAt;

    // One booking -> many passengers. cascade = saving a booking saves its passengers too.
    @OneToMany(mappedBy = "booking", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Passenger> passengers = new ArrayList<>();

    protected Booking() {}

    public Booking(String pnr, BookingStatus status, String contactEmail, Flight flight,
                   User user, int totalPriceInr, int totalPaidInr) {
        this(pnr, status, contactEmail, flight, user, totalPriceInr, totalPaidInr, null);
    }

    public Booking(String pnr, BookingStatus status, String contactEmail, Flight flight,
                   User user, int totalPriceInr, int totalPaidInr, String idempotencyKey) {
        this.pnr = pnr;
        this.status = status;
        this.contactEmail = contactEmail;
        this.flight = flight;
        this.user = user;
        this.totalPriceInr = totalPriceInr;
        this.totalPaidInr = totalPaidInr;
        this.idempotencyKey = idempotencyKey;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getPnr() { return pnr; }
    public BookingStatus getStatus() { return status; }
    public String getContactEmail() { return contactEmail; }
    public Flight getFlight() { return flight; }
    public int getTotalPriceInr() { return totalPriceInr; }
    public int getTotalPaidInr() { return totalPaidInr; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public List<Passenger> getPassengers() { return Collections.unmodifiableList(passengers); }
    public int getRefundedInr() { return refundedInr; }
    public LocalDateTime getCancelledAt() { return cancelledAt; }

    // Keeps both sides of the relationship in sync.
    public void addPassenger(String fullName) {
        Passenger p = new Passenger(fullName);
        p.setBooking(this);
        passengers.add(p);
    }

    public void confirmPayment(int amountInr) {
        this.status = BookingStatus.CONFIRMED;
        this.totalPaidInr = amountInr;
    }

    public void cancel(int refundInr) {
        this.status = BookingStatus.CANCELLED;
        this.refundedInr = refundInr;
        this.cancelledAt = LocalDateTime.now();
    }
}
