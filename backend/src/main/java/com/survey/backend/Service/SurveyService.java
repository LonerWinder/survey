package com.survey.backend.Service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.survey.backend.Entity.BlockEntity;
import com.survey.backend.Entity.SurveyEntity;
import com.survey.backend.Entity.UserEntity;
import com.survey.backend.Repository.AnswerRepository;
import com.survey.backend.Repository.BlockRepository;
import com.survey.backend.Repository.OptionRepository;
import com.survey.backend.Repository.ResponseRepository;
import com.survey.backend.Repository.SurveyRepository;
import com.survey.backend.Repository.UserRepository;

@Service
public class SurveyService {
    private final SurveyRepository surveyRepository;
    private final UserRepository userRepository;
    private final BlockRepository blockRepository;
    private final OptionRepository optionRepository;
    private final ResponseRepository responseRepository;
    private final AnswerRepository answerRepository;

    public SurveyService(SurveyRepository surveyRepository, UserRepository userRepository,
            BlockRepository blockRepository, OptionRepository optionRepository,
            ResponseRepository responseRepository, AnswerRepository answerRepository) {
        this.surveyRepository = surveyRepository;
        this.userRepository = userRepository;
        this.blockRepository = blockRepository;
        this.optionRepository = optionRepository;
        this.responseRepository = responseRepository;
        this.answerRepository = answerRepository;
    }

    @Transactional
    public SurveyEntity create(Integer userId, String name, LocalDateTime start,
            LocalDateTime end, boolean point, int icon, boolean archive) {
        if (name == null || name.isBlank() || name.length() > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "問卷名稱需為 1~50 字");
        if (start == null || end == null || !end.isAfter(start))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "結束時間需晚於開始時間");
        UserEntity builder = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "使用者不存在"));

        return surveyRepository.save(new SurveyEntity(name, builder, start, end, point, icon, archive));
    }

    public List<SurveyEntity> findAll() {
        return surveyRepository.findBySurveyArchiveFalse();
    }

    public List<SurveyEntity> findByBuilder(Integer userId) {
        return surveyRepository.findBySurveyBuilder_UserIdAndSurveyArchiveFalse(userId);
    }

    public List<SurveyEntity> findArchive(Integer userId) {
        return surveyRepository.findBySurveyBuilder_UserIdAndSurveyArchiveTrue(userId);
    }

    public SurveyEntity findOne(Integer surveyId) {
        return surveyRepository.findById(surveyId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "問卷不存在"));
    }
    @Transactional
    public SurveyEntity update(Integer userId, Integer surveyId, String name,
            LocalDateTime start, LocalDateTime end,
            boolean point, int icon, boolean archive) {
        if (name == null || name.isBlank() || name.length() > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "問卷名稱需為 1~50 字");
        if (start == null || end == null || !end.isAfter(start))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "結束時間需晚於開始時間");

        SurveyEntity s = findOne(surveyId);
        if (!s.getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能修改自己的問卷");

        s.setSurveyName(name);
        s.setSurveyStart(start);
        s.setSurveyEnd(end);
        s.setSurveyPoint(point);
        s.setSurveyIcon(icon);
        s.setSurveyArchive(archive);
        return s;   // @Transactional 結束時會自動存回資料庫，不用再呼叫 save()
    }

    /**
     * 刪除問卷，連同題目、選項、所有人的填答紀錄一起刪除。
     * 刪除順序要照外鍵由下往上：作答 → 填答 → 選項 → 題目 → 問卷
     */
    @Transactional
    public void delete(Integer userId, Integer surveyId) {
        SurveyEntity s = findOne(surveyId);
        if (!s.getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能刪除自己的問卷");

        answerRepository.deleteAll(answerRepository.findByAnswerResponse_ResponseSurvey_SurveyId(surveyId));
        responseRepository.deleteAll(responseRepository.findByResponseSurvey_SurveyIdOrderByResponseTimeAsc(surveyId));
        List<BlockEntity> blocks = blockRepository.findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(surveyId);
        for (BlockEntity b : blocks) {
            optionRepository.deleteByOptionBlock_BlockId(b.getBlockId());
        }
        blockRepository.deleteAll(blocks);
        surveyRepository.delete(s);
    }
}
