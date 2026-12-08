import { asyncHandler } from "../utils/asyncHandler.js";
import * as followService from "../services/follow.service.js";

export const getFollowStatus = asyncHandler(async (req, res) => {
  const data = await followService.getFollowStatus(req.params.id, req.user?._id);
  res.status(200).json({ success: true, data });
});

export const followBlog = asyncHandler(async (req, res) => {
  const data = await followService.followBlog(req.params.id, req.user._id);
  res.status(200).json({ success: true, data, message: "Ahora sigues este blog" });
});

export const unfollowBlog = asyncHandler(async (req, res) => {
  const data = await followService.unfollowBlog(req.params.id, req.user._id);
  res.status(200).json({ success: true, data, message: "Dejaste de seguir este blog" });
});
