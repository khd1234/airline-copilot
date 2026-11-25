package com.example.bookingcore.booking;

import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    // Fetch the flight and passengers together with the booking (avoids N+1).
    @EntityGraph(attributePaths = {"flight", "passengers"})
    Optional<Booking> findByPnr(String pnr);

    boolean existsByPnr(String pnr);
}