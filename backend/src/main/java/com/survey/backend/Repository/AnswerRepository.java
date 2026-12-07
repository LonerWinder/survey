package com.survey.backend.Repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.survey.backend.Entity.AnswerEntity;

public interface AnswerRepository extends JpaRepository<AnswerEntity, Integer> {
    List<AnswerEntity> findByAnswerResponse_ResponseId(Integer responseId);

    // 刪除題目、選項前要先刪掉引用它們的作答（外鍵）
    void deleteByAnswerBlock_BlockId(Integer blockId);

    void deleteByAnswerOption_OptionId(Integer optionId);

    // 統計用：整份問卷的所有作答
    List<AnswerEntity> findByAnswerResponse_ResponseSurvey_SurveyId(Integer surveyId);
}
