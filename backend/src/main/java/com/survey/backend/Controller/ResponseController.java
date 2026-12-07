package com.survey.backend.Controller;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.survey.backend.Service.ResponseService;
import com.survey.backend.Service.ResponseService.AnswerInput;
import com.survey.backend.Service.ResponseService.Result;
import com.survey.backend.Service.ResponseService.Stats;

@RestController
@RequestMapping("/survey/{surveyId}/response")
public class ResponseController {
    private final ResponseService responseService;

    public ResponseController(ResponseService responseService) {
        this.responseService = responseService;
    }

    public record SubmitRequest(List<AnswerInput> answers) {
    }

    /** 自己填過這份問卷了沒；填過的話包含得分 */
    @GetMapping("/me")
    public Result mine(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId) {
        return responseService.findMine(userId, surveyId);
    }

    /** 送出作答（每人只能一次，重複送出回 409） */
    @PostMapping("/me")
    public Result submit(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId,
            @RequestBody SubmitRequest req) {
        return responseService.submit(userId, surveyId, req.answers());
    }

    /** 整份問卷的作答統計（只有問卷建立者能看，其他人回 403） */
    @GetMapping("/stats")
    public Stats stats(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId) {
        return responseService.stats(userId, surveyId);
    }
}
