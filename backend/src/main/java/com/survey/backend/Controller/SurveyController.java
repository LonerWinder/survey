package com.survey.backend.Controller;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;

import com.survey.backend.Entity.SurveyEntity;
import com.survey.backend.Service.SurveyService;

@RestController
@RequestMapping("/survey")
public class SurveyController {
    private final SurveyService surveyService;

    SurveyController(SurveyService surveyService) {
        this.surveyService = surveyService;
    }

    // 回傳給前端的格式
    public record SurveyResponse(Integer id, String name,
            Integer builderId, String builderName,
            LocalDateTime start, LocalDateTime end,
            boolean point, int icon,
            boolean archive) { // ① 加欄位
        static SurveyResponse from(SurveyEntity s) {
            return new SurveyResponse(
                    s.getSurveyId(),
                    s.getSurveyName(),
                    s.getSurveyBuilder().getUserId(),
                    s.getSurveyBuilder().getUserName(),
                    s.getSurveyStart(),
                    s.getSurveyEnd(),
                    s.isSurveyPoint(),
                    s.getSurveyIcon(),
                    s.isSurveyArchive()); // ② 對應的值
        }
    }

    public record CreateSurveyRequest(String name, // userId 拿掉了
            LocalDateTime start, LocalDateTime end,
            boolean point, int icon, boolean archive) {
    }

    @PostMapping
    public SurveyResponse create(@AuthenticationPrincipal Integer userId,
            @RequestBody CreateSurveyRequest req) {
        return SurveyResponse.from(surveyService.create(
                userId, req.name(), req.start(), req.end(), req.point(), req.icon(), req.archive()));
    }

    @GetMapping("/mine")
    public List<SurveyResponse> mine(@AuthenticationPrincipal Integer userId) {
        return surveyService.findByBuilder(userId).stream()
                .map(SurveyResponse::from)
                .toList();
    }

    @GetMapping("/all")
    public List<SurveyResponse> all() {
        return surveyService.findAll().stream()
                .map(SurveyResponse::from)
                .toList();
    }

    @GetMapping("/archive")
    public List<SurveyResponse> archive(@AuthenticationPrincipal Integer userId) {
        return surveyService.findArchive(userId).stream()
                .map(SurveyResponse::from)
                .toList();
    }

    @GetMapping("/{id}") // 取得特定id的資料
    public SurveyResponse one(@PathVariable Integer id) {
        return SurveyResponse.from(surveyService.findOne(id));
    }

    @PutMapping("/{id}") // 修改特定id的資料
    public SurveyResponse update(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer id,
            @RequestBody CreateSurveyRequest req) {
        return SurveyResponse.from(surveyService.update(
                userId, id, req.name(), req.start(), req.end(),
                req.point(), req.icon(), req.archive()));
    }

    @DeleteMapping("/{id}") // 刪除問卷（連同題目、選項、填答紀錄），成功回 204
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer id) {
        surveyService.delete(userId, id);
    }
}
