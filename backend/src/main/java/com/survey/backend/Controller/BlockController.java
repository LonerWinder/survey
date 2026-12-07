package com.survey.backend.Controller;

import java.util.List;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import com.survey.backend.Entity.BlockEntity;
import com.survey.backend.Service.BlockService;

@RestController
@RequestMapping("/survey/{surveyId}/block")
public class BlockController {
    private final BlockService blockService;

    public BlockController(BlockService blockService) {
        this.blockService = blockService;
    }

    public record CreateBlockRequest(String type, String title, String subtitle, Integer point, Boolean required) {
    }

    public record BlockResponse(Integer id, int order, String type,
            String title, String subtitle, Integer point, boolean required) {
        static BlockResponse from(BlockEntity b) {
            return new BlockResponse(b.getBlockId(), b.getBlockOrder(),
                    b.getBlockType(), b.getBlockTitle(), b.getBlockSubTitle(), b.getBlockPoint(),
                    b.isBlockRequired());
        }
    }

    @PostMapping
    public BlockResponse create(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId,
            @RequestBody CreateBlockRequest req) {
        return BlockResponse.from(blockService.create(
                userId, surveyId, req.type(), req.title(), req.subtitle(), req.point(), req.required()));
    }

    @GetMapping
    public List<BlockResponse> list(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId) {
        return blockService.findReadable(userId, surveyId).stream()
                .map(BlockResponse::from).toList();
    }

    @PutMapping("/{id}")
    public BlockResponse update(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId,
            @PathVariable Integer id,
            @RequestBody CreateBlockRequest req) {
        return BlockResponse.from(blockService.update(
                userId, surveyId, id, req.type(), req.title(), req.subtitle(), req.point(), req.required()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT) // 成功回 204
    public void delete(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId,
            @PathVariable Integer id) {
        blockService.delete(userId, surveyId, id);
    }

    // BlockController
    public record ReorderRequest(List<Integer> ids) {
    }

    @PutMapping("/order")
    public List<BlockResponse> reorder(@AuthenticationPrincipal Integer userId,
            @PathVariable Integer surveyId,
            @RequestBody ReorderRequest req) {
        return blockService.reorder(userId, surveyId, req.ids()).stream()
                .map(BlockResponse::from).toList();
    }
}
