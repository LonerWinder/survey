package com.survey.backend.Service;

import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.survey.backend.Repository.UserRepository;
import com.survey.backend.Entity.UserEntity;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    // 建構子注入：Spring 會自動傳入 UserRepository
    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public UserEntity create(String name, String password) {
        if (name == null || name.isBlank() || password == null || password.isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "帳號與密碼不可為空白");
        if (userRepository.existsByUserName(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT); // 409
        }
        return userRepository.save(new UserEntity(name, passwordEncoder.encode(password)));
    }

    public UserEntity findById(Integer id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    public Optional<UserEntity> login(String name, String rawPassword) {
        return userRepository.findByUserName(name) // 回傳 Optional
                .filter(u -> passwordEncoder.matches(rawPassword, u.getUserPassword()));// 用密碼篩選 Optional 內的使用者
    }
}
