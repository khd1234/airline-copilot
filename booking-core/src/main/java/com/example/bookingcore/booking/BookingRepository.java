package com.example.bookingcore.booking;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @EntityGraph(attributePaths = {"flight", "passengers"})
    Optional<Booking> findByPnrAndUserId(String pnr, Long userId);

    @EntityGraph(attributePaths = {"flight", "passengers"})
    List<Booking> findByUserId(Long userId);

    boolean existsByPnr(String pnr);
}