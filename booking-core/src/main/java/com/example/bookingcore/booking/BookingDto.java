package com.example.bookingcore.booking;

import java.time.LocalDateTime;
import java.util.List;

import com.example.bookingcore.flight.Flight;
import com.fasterxml.jackson.annotation.JsonProperty;

public record BookingDto(
        String pnr,
        String status,
        String passenger,            // lead passenger, kept so the agent contract still works
        List<String> passengers,
        @JsonProperty("flight_id") String flightId,
        @JsonProperty("flight_no") String flightNo,
        String origin,
        String destination,
        LocalDateTime departure,
        LocalDateTime arrival,
        @JsonProperty("fare_type") String fareType,
        @JsonProperty("total_price_inr") int totalPriceInr,
        @JsonProperty("total_paid_inr") int totalPaidInr,
        @JsonProperty("refunded_inr") int refundedInr) {

    public static BookingDto from(Booking b) {
        Flight f = b.getFlight();
        List<String> names = b.getPassengers().stream().map(Passenger::getFullName).toList();
        return new BookingDto(
                b.getPnr(),
                b.getStatus().name(),
                names.isEmpty() ? null : names.get(0),
                names,
                f.getFlightId(),
                f.getFlightNo(),
                f.getOrigin(),
                f.getDestination(),
                f.getDeparture(),
                f.getArrival(),
                f.getFareType(),
                b.getTotalPriceInr(),
                b.getTotalPaidInr(),
                b.getRefundedInr());
    }
}