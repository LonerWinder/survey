package com.survey.backend.Entity;

import java.time.LocalDateTime;

import jakarta.persistence.*;

@Entity
@Table(name = "user")
public class UserEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Integer userId;

    @Column(name = "user_password", nullable = false, length = 255)
    private String userPassword;

    protected UserEntity() {
    } // JPA 需要

    public UserEntity(String userName, String userPassword) {
        this.userName = userName;
        this.userPassword = userPassword;
    }

    @PrePersist
    void onCreate() {
        this.userCreate = LocalDateTime.now(); // 不然 nullable=false 會存檔失敗
    }

    @Column(name = "user_name", nullable = false, length = 50)
    private String userName;

    @Column(name = "user_create", nullable = false, updatable = false)
    private LocalDateTime userCreate;

    public Integer getUserId() {
        return userId;
    }

    public String getUserName() {
        return userName;
    }

    public LocalDateTime getUserCreate() {
        return userCreate;
    }

    public String getUserPassword() {
        return userPassword;
    }
}
