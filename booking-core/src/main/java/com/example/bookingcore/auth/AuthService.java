package com.example.bookingcore.auth;

import com.example.bookingcore.common.ConflictException;
import com.example.bookingcore.common.UnauthorizedException;
import com.example.bookingcore.user.Role;
import com.example.bookingcore.user.User;
import com.example.bookingcore.user.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (users.existsByEmail(email)) {
            throw new ConflictException("Email already registered");
        }
        User user = users.save(new User(
                email,
                passwordEncoder.encode(request.password()),   // hash it, never store the password
                request.fullName().trim(),
                Role.CUSTOMER));
        return tokenFor(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = users.findByEmail(request.email().trim().toLowerCase())
                .filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
                // Same message for "no such email" and "wrong password", so an attacker
                // can't use login to discover which emails are registered.
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));
        return tokenFor(user);
    }

    private AuthResponse tokenFor(User user) {
        return new AuthResponse(jwtService.createToken(user), "Bearer", jwtService.expirySeconds());
    }
}