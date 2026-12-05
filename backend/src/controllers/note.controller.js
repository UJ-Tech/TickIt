const noteService = require('../services/note.service');
const { validateNoteCreate, validateNotePatch } = require('../validators/note.validator');

function createNoteController(service = noteService) {
  async function list(req, res) {
    const notes = await service.listNotes(req.supabase, req.params.workspaceId);
    res.status(200).json({ notes });
  }
  async function create(req, res) {
    const payload = validateNoteCreate(req.body);
    const note = await service.createNote(req.supabase, req.params.workspaceId, req.user.id, payload);
    res.status(201).json({ note });
  }
  async function getById(req, res) {
    const note = await service.getNote(req.supabase, req.params.workspaceId, req.params.noteId);
    res.status(200).json({ note });
  }
  async function patch(req, res) {
    const updates = validateNotePatch(req.body);
    const note = await service.updateNote(req.supabase, req.params.workspaceId, req.params.noteId, updates);
    res.status(200).json({ note });
  }
  async function softDelete(req, res) {
    const result = await service.softDeleteNote(req.supabase, req.params.workspaceId, req.params.noteId);
    res.status(200).json(result);
  }
  async function hardDelete(req, res) {
    const result = await service.hardDeleteNote(req.supabase, req.params.workspaceId, req.params.noteId);
    res.status(200).json(result);
  }
  return { list, create, getById, patch, softDelete, hardDelete };
}

module.exports = { createNoteController };
