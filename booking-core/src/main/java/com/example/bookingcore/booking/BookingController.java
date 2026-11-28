package com.example.bookingcore.booking;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class BookingController {

    private final BookingService service;

    public BookingController(BookingService service) {
        this.service = service;
    }

    // @AuthenticationPrincipal Jwt = the verified token of whoever is calling.
    @GetMapping("/bookings/{pnr}")
    public BookingDto get(@PathVariable String pnr, @AuthenticationPrincipal Jwt jwt) {
        return service.getByPnr(pnr, userId(jwt));
    }

    @GetMapping("/bookings")
    public List<BookingDto> getBookings(@AuthenticationPrincipal Jwt jwt) {
        return service.getByUserId(userId(jwt));
    }

    @PostMapping("/bookings")
    public ResponseEntity<BookingDto> create(@Valid @RequestBody CreateBookingRequest request,
                                             @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request, userId(jwt)));
    }

    // We put the user id in the token's "sub" (subject) claim.
    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}