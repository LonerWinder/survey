package com.survey.backend.Repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.survey.backend.Entity.UserEntity;

import java.util.Optional;

public interface UserRepository extends JpaRepository<UserEntity, Integer> {
    Optional<UserEntity> findByUserName(String userName);

    boolean existsByUserName(String userName);
}
