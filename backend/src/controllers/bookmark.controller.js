import { asyncHandler } from "../utils/asyncHandler.js";
import * as bookmarkService from "../services/bookmark.service.js";

export const getBookmarkStatus = asyncHandler(async (req, res) => {
  const data = await bookmarkService.getBookmarkStatus(req.params.id, req.user?._id);
  res.status(200).json({ success: true, data });
});

export const addBookmark = asyncHandler(async (req, res) => {
  const data = await bookmarkService.addBookmark(req.params.id, req.user._id);
  res.status(200).json({ success: true, data, message: "Artículo guardado" });
});

export const removeBookmark = asyncHandler(async (req, res) => {
  const data = await bookmarkService.removeBookmark(req.params.id, req.user._id);
  res.status(200).json({ success: true, data, message: "Eliminado de guardados" });
});

export const listMyBookmarks = asyncHandler(async (req, res) => {
  const data = await bookmarkService.listMyBookmarks(req.user._id, req.query);
  res.status(200).json({ success: true, data });
});
