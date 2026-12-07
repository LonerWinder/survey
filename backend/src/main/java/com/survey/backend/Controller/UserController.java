package com.survey.backend.Controller;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import com.survey.backend.Entity.UserEntity;
import com.survey.backend.Service.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@RestController
@RequestMapping("/user")
public class UserController {
    private final UserService userService;
    private final SecurityContextRepository securityContextRepository;

    public UserController(UserService userService, SecurityContextRepository securityContextRepository) {
        this.userService = userService;
        this.securityContextRepository = securityContextRepository;
    }

    public record CreateUserRequest(String name, String password) {
    }

    // 回傳給前端的格式（不含密碼）
    public record UserResponse(Integer id, String name, LocalDateTime createdAt) {
        static UserResponse from(UserEntity u) {
            return new UserResponse(u.getUserId(), u.getUserName(), u.getUserCreate());
        }
    }

    @PostMapping
    public UserResponse create(@RequestBody CreateUserRequest req) {
        return UserResponse.from(userService.create(req.name(), req.password()));
    }

    public record LoginRequest(String name, String password) {
    }

    @PostMapping("/login")
    public UserResponse login(@RequestBody LoginRequest req,
            HttpServletRequest request, HttpServletResponse response) {
        UserEntity u = userService.login(req.name(), req.password())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));

        // 1. 建立「已登入」的 Authentication，principal 放 userId
        // （有傳第三個參數 authorities 的建構子，才會被視為已驗證）
        var auth = new UsernamePasswordAuthenticationToken(u.getUserId(), null, List.of());

        // 2. 放進 SecurityContext
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);

        // 3. 換一個新的 session id（防止 session fixation 攻擊），再明確存進 session
        request.getSession(true);
        request.changeSessionId();
        securityContextRepository.saveContext(context, request, response);

        return UserResponse.from(u);
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal Integer userId) {
        return UserResponse.from(userService.findById(userId));
    }
}