package com.survey.backend.Repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.survey.backend.Entity.ResponseEntity;

public interface ResponseRepository extends JpaRepository<ResponseEntity, Integer> {
    Optional<ResponseEntity> findByResponseSurvey_SurveyIdAndResponseUser_UserId(Integer surveyId, Integer userId);

    boolean existsByResponseSurvey_SurveyIdAndResponseUser_UserId(Integer surveyId, Integer userId);

    List<ResponseEntity> findByResponseSurvey_SurveyIdOrderByResponseTimeAsc(Integer surveyId);
}
