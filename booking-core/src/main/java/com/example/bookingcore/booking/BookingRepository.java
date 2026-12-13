package com.example.bookingcore.booking;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.status = :status and b.createdAt < :cutoff")
    List<Booking> findPendingPaymentBeforeForUpdate(
            @Param("status") BookingStatus status,
            @Param("cutoff") LocalDateTime cutoff);

    @EntityGraph(attributePaths = {"flight", "passengers"})
    Optional<Booking> findByPnrAndUserId(String pnr, Long userId);

    @EntityGraph(attributePaths = {"flight", "passengers"})
    List<Booking> findByUserIdOrderByIdDesc(Long userId);

    @EntityGraph(attributePaths = {"flight", "passengers"})
    Optional<Booking> findByUserIdAndIdempotencyKey(Long userId, String idempotencyKey);

     // For changing a booking: locks the row (SELECT ... FOR UPDATE) until the transaction
    // ends, so two requests can't change the same booking at the same time.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.pnr = :pnr and b.user.id = :userId")
    Optional<Booking> findForUpdate(@Param("pnr") String pnr, @Param("userId") Long userId);


    boolean existsByPnr(String pnr);
}
