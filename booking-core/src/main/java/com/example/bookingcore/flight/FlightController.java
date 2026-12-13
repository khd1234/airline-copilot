package com.example.bookingcore.flight;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.bookingcore.common.Airports;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@Tag(name = "Flights", description = "Search and view flight information")
public class FlightController {

    private final FlightService service;

    public FlightController(FlightService service) {
        this.service = service;
    }

    @GetMapping("/flights/search")
    @Operation(summary = "Search flights", description = "Searches by route and departure date; max_price is optional.")
    @ApiResponse(responseCode = "400", description = "Missing or invalid search parameters")
    public List<FlightDto> search(
            @RequestParam String origin,
            @RequestParam String destination,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam (required=false) Integer max_price) {
        return service.search(origin, destination, date, max_price);
    }

    @GetMapping("/flights/{flightId}")
    @Operation(summary = "Get a flight", description = "Returns flight details and the current fare and seat availability.")
    @ApiResponse(responseCode = "404", description = "Flight not found")
    public FlightDto get(@PathVariable String flightId) {
        return service.getByFlightId(flightId);
    }

    @GetMapping("/airports")
    @Operation(summary = "List airports", description = "Returns supported airport codes and their city names.")
    public Map<String, String> airports() {
        return Airports.CODES;
    }
}
