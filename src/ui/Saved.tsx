import { useState } from 'react'
import { BookmarkPlus, Check, Heart, Link2, Pencil, Trash2 } from 'lucide-react'
import { sceneById, styles, thumbnail } from '../catalog.ts'
import { activeMix, get, notify, set, toggleFavorite, usePlayer, type Preset } from '../state.ts'
import { activate, play } from '../player.ts'
import { IconButton } from './primitives.tsx'
import { usePanelFocus } from './focus.ts'
import { Share } from './Share.tsx'

export function SaveMix({ entry, done }: { entry?: Preset; done: () => void }) {
  const state = usePlayer()
  const [name, rename] = useState(entry?.name ?? sceneById(state.scene).name)
  const [replace, setReplace] = useState(false)
  return (
    <form
      className="save-mix"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        const current = get()
        const fresh = { scene: current.scene, style: current.style, recipe: activeMix(current) }
        const saved: Preset = {
          ...(entry && !replace ? entry : fresh),
          id: entry?.id ?? Date.now().toString(36),
          name: name.trim(),
        }
        set({
          presets: entry
            ? current.presets.map((p) => (p.id === saved.id ? saved : p))
            : [saved, ...current.presets],
        })
        done()
        notify(entry ? 'Mix updated' : 'Mix saved to your library')
      }}
    >
      <label htmlFor="mix-name">Mix name</label>
      <input
        id="mix-name"
        autoFocus
        maxLength={48}
        type="text"
        value={name}
        required
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => rename(e.currentTarget.value)}
      />
      {entry && (
        <label className="check">
          <input
            type="checkbox"
            checked={replace}
            onChange={(e) => setReplace(e.currentTarget.checked)}
          />
          Replace with the current scene and sounds
        </label>
      )}
      <p className="muted-copy">Saves this scene, style, and sound mix on this device.</p>
      <div className="panel-actions">
        <button className="text-link" type="button" onClick={done}>
          Cancel
        </button>
        <button className="primary" disabled={!name.trim()}>
          <Check size={16} />
          {entry ? 'Update mix' : 'Save mix'}
        </button>
      </div>
    </form>
  )
}

export function Library() {
  const { presets, favorites, style } = usePlayer()
  const [sharing, share] = useState(false)
  const [editing, edit] = useState<Preset | 'new' | null>(null)
  const [removing, remove] = useState<string | null>(null)
  const focusAfter = usePanelFocus()
  if (sharing)
    return (
      <Share
        back={() => {
          focusAfter('share')
          share(false)
        }}
      />
    )
  if (editing)
    return (
      <SaveMix
        entry={editing === 'new' ? undefined : editing}
        done={() => {
          focusAfter(editing === 'new' ? 'save' : 'edit-' + editing.id)
          edit(null)
        }}
      />
    )
  return (
    <>
      <div className="group-heading">
        <h3>Saved mixes</h3>
        <button data-focus="save" className="text-link accent small" onClick={() => edit('new')}>
          <BookmarkPlus size={16} />
          Save current
        </button>
      </div>
      {presets.length === 0 && (
        <p className="muted-copy">
          Save a mix to keep a particular scene, style, and combination of sounds together.
        </p>
      )}
      {presets.map((p) => (
        <div className="saved-item" key={p.id}>
          {removing === p.id ? (
            <>
              <span id="delete-prompt" className="remove-confirm">
                Delete “{p.name}”?
              </span>
              <button
                aria-describedby="delete-prompt"
                data-focus="cancel-delete"
                className="text-link"
                onClick={() => {
                  focusAfter('delete-' + p.id)
                  remove(null)
                }}
              >
                Cancel
              </button>
              <button
                className="action danger"
                aria-describedby="delete-prompt"
                onClick={() => {
                  focusAfter('save')
                  notify('Mix deleted')
                  set({ presets: presets.filter((item) => item.id !== p.id) })
                  remove(null)
                }}
              >
                Delete
              </button>
            </>
          ) : (
            <>
              <button
                className="saved-choice"
                onClick={() => {
                  activate(p.scene, p)
                  play()
                  set({ panel: null })
                }}
              >
                <img src={thumbnail(p.scene, p.style)} alt="" />
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {sceneById(p.scene).name} · {styles[p.style]}
                  </small>
                </span>
              </button>
              <IconButton data-focus={'edit-' + p.id} label={'Edit ' + p.name} onClick={() => edit(p)}>
                <Pencil size={16} />
              </IconButton>
              <IconButton
                data-focus={'delete-' + p.id}
                label={'Delete ' + p.name}
                onClick={() => {
                  focusAfter('cancel-delete')
                  remove(p.id)
                }}
              >
                <Trash2 size={16} />
              </IconButton>
            </>
          )}
        </div>
      ))}
      <div className="rule" />
      <div className="group-heading">
        <h3>Favorite scenes</h3>
      </div>
      {favorites.length === 0 && (
        <p className="muted-copy">Tap the heart next to a scene’s name to keep it here.</p>
      )}
      {favorites.map((id) => (
        <div className="saved-item" key={id}>
          <button
            className="saved-choice"
            onClick={() => {
              activate(id)
              set({ panel: null })
            }}
          >
            <img src={thumbnail(id, style)} alt="" />
            <span>
              <strong>{sceneById(id).name}</strong>
            </span>
          </button>
          <IconButton
            data-focus={'remove-' + id}
            label={'Remove ' + sceneById(id).name + ' from favorites'}
            onClick={() => {
              const next = favorites.find((favorite) => favorite !== id)
              focusAfter(next ? 'remove-' + next : 'save')
              toggleFavorite(id)
            }}
          >
            <Heart size={18} fill="currentColor" />
          </IconButton>
        </div>
      ))}
      {!window.emberfallAsset && location.protocol !== 'file:' && (
        <div className="panel-actions">
          <button
            data-focus="share"
            className="text-link accent"
            type="button"
            onClick={() => {
              remove(null)
              share(true)
            }}
          >
            <Link2 size={17} /> Share current mix
          </button>
        </div>
      )}
    </>
  )
}
