import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  useChat,
  useConnectionState,
  useDataChannel,
  useRoomContext,
} from '@livekit/components-react'
import { ConnectionState } from 'livekit-client'
import './courseLive.page.css'

interface LivePoll {
  id: string
  question: string
  options: string[]
  votes: Record<string, number>
  closed: boolean
}

const LIVE_REACTIONS = [
  { emoji: '👏', label: 'Applaudir' },
  { emoji: '💡', label: 'Bonne idée' },
  { emoji: '❓', label: 'J’ai une question' },
  { emoji: '🐢', label: 'Plus lentement' },
  { emoji: '❤️', label: 'J’aime' },
] as const

type ReactionEmoji = (typeof LIVE_REACTIONS)[number]['emoji']

interface ReactionBurst {
  id: string
  emoji: ReactionEmoji
  name: string
}

type LiveEvent =
  | { type: 'reaction'; emoji: ReactionEmoji }
  | { type: 'present' }
  | { type: 'hand'; raised: boolean }
  | { type: 'present-request' }
  | {
      type: 'poll-start'
      poll: Omit<LivePoll, 'votes' | 'closed'> & {
        votes?: Record<string, number>
        closed?: boolean
      }
    }
  | { type: 'poll-vote'; pollId: string; optionIndex: number }
  | { type: 'poll-end'; pollId: string }
  | { type: 'sync-request' }

interface Attendee {
  identity: string
  name: string
}

function isLiveEvent(value: unknown): value is LiveEvent {
  if (!value || typeof value !== 'object' || !('type' in value)) return false
  const event = value as Record<string, unknown>

  switch (event.type) {
    case 'present':
    case 'sync-request':
      return true
    case 'reaction':
      return (
        typeof event.emoji === 'string' &&
        LIVE_REACTIONS.some((reaction) => reaction.emoji === event.emoji)
      )
    case 'hand':
      return typeof event.raised === 'boolean'
    case 'present-request':
      return true
    case 'poll-start': {
      const poll = event.poll
      if (!poll || typeof poll !== 'object') return false
      const pollOptions = 'options' in poll ? poll.options : null
      if (
        !('id' in poll) ||
        typeof poll.id !== 'string' ||
        poll.id.length > 100 ||
        !('question' in poll) ||
        typeof poll.question !== 'string' ||
        poll.question.length > 180 ||
        !Array.isArray(pollOptions) ||
        pollOptions.length < 2 ||
        pollOptions.length > 4 ||
        !pollOptions.every((option) => typeof option === 'string' && option.length <= 100)
      ) {
        return false
      }
      if ('votes' in poll) {
        if (!poll.votes || typeof poll.votes !== 'object') return false
        if (!Object.values(poll.votes).every(
          (vote) => typeof vote === 'number' && Number.isInteger(vote) && vote >= 0 && vote < pollOptions.length,
        )) {
          return false
        }
      }
      return !('closed' in poll) || typeof poll.closed === 'boolean'
    }
    case 'poll-vote':
      return (
        typeof event.pollId === 'string' &&
        typeof event.optionIndex === 'number' &&
        Number.isInteger(event.optionIndex) &&
        event.optionIndex >= 0 &&
        event.optionIndex < 4
      )
    case 'poll-end':
      return typeof event.pollId === 'string'
    default:
      return false
  }
}

interface CourseLiveReactionsProps {
  isHost: boolean
  hostIdentity: string
  onError: (message: string) => void
}

export default function CourseLiveReactions({
  isHost,
  hostIdentity,
  onError,
}: CourseLiveReactionsProps) {
  const room = useRoomContext()
  const connectionState = useConnectionState(room)
  const { chatMessages, send: sendChat, isSending: isSendingChat } = useChat()
  const localIdentity = room.localParticipant.identity
  const localName = room.localParticipant.name || 'Vous'
  const canManagePoll = isHost && localIdentity === hostIdentity
  const [attendees, setAttendees] = useState<Attendee[]>([])
  const [raisedHands, setRaisedHands] = useState<Attendee[]>([])
  const [presentationRequests, setPresentationRequests] = useState<Attendee[]>([])
  const [reactionBursts, setReactionBursts] = useState<ReactionBurst[]>([])
  const [reactionMenuOpen, setReactionMenuOpen] = useState(false)
  const [hasCheckedIn, setHasCheckedIn] = useState(false)
  const [handRaised, setHandRaised] = useState(false)
  const [hasRequestedPresentation, setHasRequestedPresentation] = useState(false)
  const [poll, setPoll] = useState<LivePoll | null>(null)
  const [showPollComposer, setShowPollComposer] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatDraft, setChatDraft] = useState('')
  const [lastReadMessageCount, setLastReadMessageCount] = useState(0)
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const pollRef = useRef(poll)
  const reactionTimers = useRef<number[]>([])
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (chatOpen) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages, chatOpen])

  useEffect(() => {
    pollRef.current = poll
  }, [poll])

  useEffect(() => () => {
    reactionTimers.current.forEach(window.clearTimeout)
  }, [])

  const showReaction = useCallback((emoji: ReactionEmoji, name: string) => {
    const id = crypto.randomUUID()
    setReactionBursts((current) => [...current.slice(-7), { id, emoji, name }])
    const timer = window.setTimeout(() => {
      setReactionBursts((current) => current.filter((reaction) => reaction.id !== id))
      reactionTimers.current = reactionTimers.current.filter((item) => item !== timer)
    }, 2400)
    reactionTimers.current.push(timer)
  }, [])

  const handleMessage = useCallback((message: {
    from?: { identity: string; name?: string }
    payload: Uint8Array
  }) => {
    if (!message.from || message.payload.byteLength > 4096) return
    let value: unknown
    try {
      value = JSON.parse(new TextDecoder().decode(message.payload))
    } catch {
      return
    }
    if (!isLiveEvent(value)) return

    const sender = message.from
    switch (value.type) {
      case 'reaction':
        showReaction(value.emoji, sender.name || 'Participant')
        break
      case 'present':
        setAttendees((current) =>
          current.some((attendee) => attendee.identity === sender.identity)
            ? current
            : [...current, { identity: sender.identity, name: sender.name || 'Participant' }],
        )
        break
      case 'hand':
        setRaisedHands((current) => value.raised
          ? current.some((person) => person.identity === sender.identity)
            ? current
            : [...current, { identity: sender.identity, name: sender.name || 'Participant' }]
          : current.filter((person) => person.identity !== sender.identity))
        break
      case 'present-request':
        setPresentationRequests((current) =>
          current.some((person) => person.identity === sender.identity)
            ? current
            : [...current, { identity: sender.identity, name: sender.name || 'Participant' }],
        )
        break
      case 'poll-start':
        if (sender.identity === hostIdentity) {
          setPoll({
            ...value.poll,
            votes: value.poll.votes ?? {},
            closed: value.poll.closed ?? false,
          })
        }
        break
      case 'poll-vote':
        setPoll((current) => {
          if (
            !current ||
            current.id !== value.pollId ||
            current.closed ||
            value.optionIndex >= current.options.length
          ) {
            return current
          }
          return {
            ...current,
            votes: { ...current.votes, [sender.identity]: value.optionIndex },
          }
        })
        break
      case 'poll-end':
        if (sender.identity === hostIdentity) {
          setPoll((current) =>
            current?.id === value.pollId ? { ...current, closed: true } : current,
          )
        }
        break
      case 'sync-request':
        if (canManagePoll && pollRef.current) {
          void room.localParticipant.publishData(
            new TextEncoder().encode(JSON.stringify({
              type: 'poll-start',
              poll: {
                id: pollRef.current.id,
                question: pollRef.current.question,
                options: pollRef.current.options,
                votes: pollRef.current.votes,
                closed: pollRef.current.closed,
              },
            })),
            {
              reliable: true,
              topic: 'course-live-reactions',
              destinationIdentities: [sender.identity],
            },
          ).catch((cause: unknown) => {
            onError(cause instanceof Error ? cause.message : 'Impossible de synchroniser le QCM.')
          })
        }
        break
    }
  }, [canManagePoll, hostIdentity, onError, room, showReaction])

  const { send } = useDataChannel('course-live-reactions', handleMessage)
  const publish = useCallback(async (event: LiveEvent) => {
    try {
      await send(new TextEncoder().encode(JSON.stringify(event)), {
        reliable: event.type !== 'reaction',
      })
    } catch (cause: unknown) {
      onError(cause instanceof Error ? cause.message : 'Impossible d’envoyer cette réaction.')
    }
  }, [onError, send])

  useEffect(() => {
    if (connectionState === ConnectionState.Connected) {
      void publish({ type: 'sync-request' })
    }
  }, [connectionState, publish])

  function react(emoji: ReactionEmoji) {
    setReactionMenuOpen(false)
    showReaction(emoji, localName)
    void publish({ type: 'reaction', emoji })
  }

  function checkIn() {
    if (hasCheckedIn) return
    setHasCheckedIn(true)
    setAttendees((current) =>
      current.some((attendee) => attendee.identity === localIdentity)
        ? current
        : [...current, { identity: localIdentity, name: localName }],
    )
    void publish({ type: 'present' })
  }

  function toggleHand() {
    const nextRaised = !handRaised
    setHandRaised(nextRaised)
    setRaisedHands((current) => nextRaised
      ? current.some((person) => person.identity === localIdentity)
        ? current
        : [...current, { identity: localIdentity, name: localName }]
      : current.filter((person) => person.identity !== localIdentity))
    void publish({ type: 'hand', raised: nextRaised })
  }

  function requestPresentation() {
    if (hasRequestedPresentation) return
    setHasRequestedPresentation(true)
    setPresentationRequests((current) => [
      ...current,
      { identity: localIdentity, name: localName },
    ])
    void publish({ type: 'present-request' })
  }

  function toggleChat() {
    const nextOpen = !chatOpen
    if (nextOpen) setLastReadMessageCount(chatMessages.length)
    setChatOpen(nextOpen)
  }

  async function sendChatMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = chatDraft.trim()
    if (!text || isSendingChat) return

    try {
      await sendChat(text)
      setChatDraft('')
    } catch (cause: unknown) {
      onError(cause instanceof Error ? cause.message : 'Impossible d’envoyer le message.')
    }
  }

  function startPoll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanedOptions = options.map((option) => option.trim()).filter(Boolean)
    const cleanedQuestion = question.trim()
    if (cleanedQuestion.length < 3 || cleanedOptions.length < 2) {
      onError('Saisissez une question et au moins deux réponses pour lancer le QCM.')
      return
    }

    const nextPoll = {
      id: crypto.randomUUID(),
      question: cleanedQuestion,
      options: cleanedOptions,
    }
    setPoll({ ...nextPoll, votes: {}, closed: false })
    setShowPollComposer(false)
    setQuestion('')
    setOptions(['', ''])
    void publish({ type: 'poll-start', poll: nextPoll })
  }

  function vote(optionIndex: number) {
    if (!poll || poll.closed) return
    setPoll((current) =>
      current
        ? { ...current, votes: { ...current.votes, [localIdentity]: optionIndex } }
        : current,
    )
    void publish({ type: 'poll-vote', pollId: poll.id, optionIndex })
  }

  function closePoll() {
    if (!poll) return
    setPoll((current) => current ? { ...current, closed: true } : current)
    void publish({ type: 'poll-end', pollId: poll.id })
  }

  const voteCounts = poll
    ? poll.options.map((_, optionIndex) =>
        Object.values(poll.votes).filter((vote) => vote === optionIndex).length,
      )
    : []
  const myVote = poll?.votes[localIdentity]

  return (
    <>
      <section className="course-live__reaction-overlay" aria-label="Réactions du live">
        <div className="course-live__reaction-bursts" aria-live="polite">
          {reactionBursts.map((reaction, index) => (
            <span
              className="course-live__reaction-burst"
              key={reaction.id}
              style={{ left: `${38 + (index % 5) * 7}%` }}
            >
              <span>{reaction.emoji}</span>
              <span>{reaction.name}</span>
            </span>
          ))}
        </div>

        <div className="course-live__chat-preview" aria-live="polite">
          {chatMessages.slice(-2).map((message) => (
            <p key={message.id}>
              <strong>{message.from?.name || 'Participant'}</strong>
              <span>{message.message}</span>
            </p>
          ))}
        </div>

        <div className="course-live__reaction-rail">
          <div
            className="course-live__reaction-options"
            hidden={!reactionMenuOpen}
            id="course-live-reaction-options"
          >
            {LIVE_REACTIONS.filter(({ emoji }) => emoji !== '❤️').map(({ emoji, label }) => (
              <button
                aria-label={label}
                className="course-live__reaction-icon"
                key={emoji}
                onClick={() => react(emoji)}
                title={label}
                type="button"
              >
                {emoji}
              </button>
            ))}
          </div>
          <button
            aria-controls="course-live-reaction-options"
            aria-expanded={reactionMenuOpen}
            aria-label={reactionMenuOpen ? 'Fermer les réactions' : 'Réagir'}
            className="course-live__reaction-icon course-live__reaction-toggle"
            onClick={() => setReactionMenuOpen((open) => !open)}
            title={reactionMenuOpen ? 'Fermer' : 'Réagir'}
            type="button"
          >
            <span aria-hidden="true">{reactionMenuOpen ? '×' : '✨'}</span>
            <span>Réagir</span>
          </button>
          <button
            aria-label="J’aime"
            className="course-live__reaction-icon course-live__reaction-icon--heart"
            onClick={() => react('❤️')}
            title="J’aime"
            type="button"
          >
            ❤️
          </button>
        </div>

      </section>

      <section className="course-live__reaction-details" aria-label="Présence et QCM">
        <div className="course-live__reaction-summary">
          <span>{attendees.length} présent{attendees.length > 1 ? 's' : ''}</span>
          {raisedHands.length > 0 && (
            <span>✋ Mains levées : {raisedHands.map((person) => person.name).join(', ')}</span>
          )}
          {presentationRequests.length > 0 && (
            <span>Demandes de présentation : {presentationRequests.map((person) => person.name).join(', ')}</span>
          )}
        </div>

        <div className="course-live__reaction-footer" aria-label="Actions du live">
          <button
            className={`course-live__reaction-action ${hasCheckedIn ? 'is-active' : ''}`}
            disabled={hasCheckedIn}
            onClick={checkIn}
            type="button"
          >
            <span aria-hidden="true">✓</span>
            Je suis là
          </button>
          <button
            className={`course-live__reaction-action ${handRaised ? 'is-active' : ''}`}
            onClick={toggleHand}
            type="button"
          >
            <span aria-hidden="true">✋</span>
            {handRaised ? 'Baisser la main' : 'Lever la main'}
          </button>
          <button
            className={`course-live__reaction-action ${hasRequestedPresentation ? 'is-active' : ''}`}
            disabled={hasRequestedPresentation}
            onClick={requestPresentation}
            type="button"
          >
            <span aria-hidden="true">▣</span>
            {hasRequestedPresentation ? 'Demande envoyée' : 'Je veux présenter'}
          </button>
          <button
            className="course-live__reaction-action"
            onClick={toggleChat}
            type="button"
          >
            <span aria-hidden="true">▤</span>
            Messages
            {!chatOpen && chatMessages.length > lastReadMessageCount && (
              <span className="course-live__chat-unread">
                {chatMessages.length - lastReadMessageCount}
              </span>
            )}
          </button>
          {canManagePoll && (
            <button
              className="course-live__reaction-action"
              disabled={Boolean(poll && !poll.closed)}
              onClick={() => {
                if (poll?.closed) setPoll(null)
                setShowPollComposer(true)
              }}
              type="button"
            >
              <span aria-hidden="true">?</span>
              {poll ? poll.closed ? 'Nouveau QCM' : 'QCM en cours' : 'Lancer un QCM'}
            </button>
          )}
        </div>

        {canManagePoll && showPollComposer && !poll && (
          <form className="course-live__poll-form" onSubmit={startPoll}>
            <h2>Lancer un QCM</h2>
          <label>
            Question
            <input
              maxLength={180}
              required
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Votre question"
            />
          </label>
          {options.map((option, index) => (
            <label key={index}>
              Réponse {index + 1}
              <input
                maxLength={100}
                value={option}
                onChange={(event) =>
                  setOptions((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? event.target.value : item,
                    ),
                  )
                }
                placeholder={`Choix ${index + 1}`}
              />
            </label>
          ))}
          {options.length < 4 && (
            <button
              className="course-live__poll-add"
              type="button"
              onClick={() => setOptions((current) => [...current, ''])}
            >
              + Ajouter un choix
            </button>
          )}
          {options.length > 2 && (
            <button
              className="course-live__poll-add"
              type="button"
              onClick={() => setOptions((current) => current.slice(0, -1))}
            >
              Retirer le dernier choix
            </button>
          )}
            <button className="course-live__join" type="submit">Lancer le QCM</button>
          </form>
        )}

        {poll && (
          <section className="course-live__poll" aria-label="QCM en direct">
          <div className="course-live__poll-heading">
            <h2>{poll.question}</h2>
            {canManagePoll && !poll.closed && (
              <button className="course-live__refresh" type="button" onClick={closePoll}>
                Terminer le QCM
              </button>
            )}
            {canManagePoll && poll.closed && (
              <button
                className="course-live__refresh"
                type="button"
                onClick={() => {
                  setPoll(null)
                  setShowPollComposer(true)
                }}
              >
                Nouveau QCM
              </button>
            )}
          </div>
          {poll.options.map((option, index) => (
            <button
              className={`course-live__poll-option ${myVote === index ? 'course-live__poll-option--selected' : ''}`}
              key={`${poll.id}-${index}`}
              type="button"
              disabled={poll.closed || canManagePoll}
              onClick={() => vote(index)}
            >
              <span>{option}</span>
              <span>
                {voteCounts[index]} vote{voteCounts[index] === 1 ? '' : 's'}
                {myVote === index ? ' · Votre réponse' : ''}
              </span>
            </button>
          ))}
          <p className="course-live__poll-status" role="status">
            {poll.closed ? 'QCM terminé' : `${Object.keys(poll.votes).length} réponse(s)`}
          </p>
          </section>
        )}
      </section>

      {chatOpen && (
        <div
          className="course-live__chat-backdrop"
          onClick={toggleChat}
          role="presentation"
        >
          <section
            aria-label="Messages de la classe"
            aria-modal="true"
            className="course-live__chat-panel"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <header className="course-live__chat-header">
              <div>
                <span className="course-live__chat-icon" aria-hidden="true">▤</span>
                <div>
                  <h2>Messages</h2>
                  <p>{chatMessages.length} échange{chatMessages.length === 1 ? '' : 's'}</p>
                </div>
              </div>
              <button
                aria-label="Fermer les messages"
                className="course-live__chat-close"
                onClick={toggleChat}
                type="button"
              >
                ×
              </button>
            </header>
            <div className="course-live__chat-messages" aria-live="polite">
              {chatMessages.length === 0 ? (
                <p className="course-live__chat-empty">Aucun message. Écrivez à la classe !</p>
              ) : (
                chatMessages.map((message) => {
                  const isOwnMessage = message.from?.identity === localIdentity
                  return (
                    <article
                      className={`course-live__chat-message ${isOwnMessage ? 'course-live__chat-message--own' : ''}`}
                      key={message.id}
                    >
                      <div>
                        <strong>{isOwnMessage ? 'Vous' : message.from?.name || 'Participant'}</strong>
                        <time dateTime={new Date(message.timestamp).toISOString()}>
                          {new Date(message.timestamp).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </time>
                      </div>
                      <p>{message.message}</p>
                    </article>
                  )
                })
              )}
              <div ref={chatEndRef} />
            </div>
            <form className="course-live__chat-form" onSubmit={(event) => void sendChatMessage(event)}>
              <input
                aria-label="Écrire à la classe"
                autoComplete="off"
                maxLength={1000}
                onChange={(event) => setChatDraft(event.target.value)}
                placeholder="Écrire à la classe..."
                value={chatDraft}
              />
              <button
                aria-label="Envoyer le message"
                disabled={!chatDraft.trim() || isSendingChat}
                type="submit"
              >
                ➤
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  )
}
