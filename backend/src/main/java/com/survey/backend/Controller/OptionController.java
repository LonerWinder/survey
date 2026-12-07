package com.survey.backend.Controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;

import com.survey.backend.Entity.OptionEntity;
import com.survey.backend.Service.OptionService;

import java.util.List;

@RestController
@RequestMapping("/survey/{surveyId}/block/{blockId}/option")
public class OptionController {
    private final OptionService optionService;

    public OptionController(OptionService optionService) {
        this.optionService = optionService;
    }

    /** answer：是否為正確答案。修改時沒傳（null）就維持原本的值 */
    public record CreateOptionRequest(String text, Boolean answer) {
    }

    /** answer 只有問卷擁有者拿得到；填答者拿到的是 null，避免看到正確答案 */
    public record OptionResponse(Integer id, int order, String text, Boolean answer) {
        static OptionResponse from(OptionEntity o, boolean withAnswer) {
            return new OptionResponse(o.getOptionId(), o.getOptionOrder(), o.getOptionText(),
                    withAnswer ? o.isOptionAnswer() : null);
        }

        static OptionResponse from(OptionEntity o) {
            return from(o, true); // 新增、修改、排序都只有擁有者能呼叫
        }
    }

    @GetMapping
    public List<OptionResponse> list(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId,
            @PathVariable Integer blockId) {
        boolean owner = optionService.isOwner(userId, surveyId, blockId);
        return optionService.findByBlock(userId, surveyId, blockId).stream()
                .map(o -> OptionResponse.from(o, owner)).toList();
    }

    @PostMapping
    public OptionResponse create(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId,
            @PathVariable Integer blockId,
            @RequestBody CreateOptionRequest req) {
        return OptionResponse.from(optionService.create(userId, surveyId, blockId, req.text(), req.answer()));
    }

    public record ReorderRequest(List<Integer> ids) {
    }

    @PutMapping("/{id}")
    public OptionResponse update(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId, @PathVariable Integer blockId,
            @PathVariable Integer id, @RequestBody CreateOptionRequest req) {
        return OptionResponse.from(optionService.update(userId, surveyId, blockId, id, req.text(), req.answer()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId, @PathVariable Integer blockId,
            @PathVariable Integer id) {
        optionService.delete(userId, surveyId, blockId, id);
    }

    @PutMapping("/order")
    public List<OptionResponse> reorder(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId, @PathVariable Integer blockId,
            @RequestBody ReorderRequest req) {
        return optionService.reorder(userId, surveyId, blockId, req.ids()).stream()
                .map(OptionResponse::from).toList();
    }
}
