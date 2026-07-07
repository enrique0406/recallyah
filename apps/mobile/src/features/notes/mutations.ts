import { useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot, Note } from "@recallyah/schemas";
import { api } from "../../lib/api";
import { SNAPSHOT_KEY } from "../habits/api";

function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// Mutaciones de notas: optimistas sobre el snapshot + sync al backend
// (fire-and-forget, como el store del web). El id lo genera el cliente
// (POST /notes recibe la nota completa).
export function useNoteMutations() {
  const qc = useQueryClient();

  const patchSnap = (fn: (notes: Note[]) => Note[]) => {
    qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (prev) =>
      prev ? { ...prev, notes: fn(prev.notes) } : prev,
    );
  };

  function addNote(body = ""): Note {
    const ts = new Date().toISOString();
    const note: Note = { id: newId(), body, pinned: false, createdAt: ts, updatedAt: ts };
    patchSnap((notes) => [note, ...notes]);
    api.request("/notes", { method: "POST", body: note }).catch(() => {});
    return note;
  }

  function updateNote(id: string, patch: Partial<Note>) {
    const ts = new Date().toISOString();
    patchSnap((notes) =>
      notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: ts } : n)),
    );
    api.request(`/notes/${id}`, { method: "PATCH", body: patch }).catch(() => {});
  }

  function deleteNote(id: string) {
    patchSnap((notes) => notes.filter((n) => n.id !== id));
    api.request(`/notes/${id}`, { method: "DELETE" }).catch(() => {});
  }

  function togglePin(id: string) {
    patchSnap((notes) => notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));
    api.request(`/notes/${id}/pin`, { method: "PATCH" }).catch(() => {});
  }

  return { addNote, updateNote, deleteNote, togglePin };
}
