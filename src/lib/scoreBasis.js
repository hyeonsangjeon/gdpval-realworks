/**
 * How a Grading Analysis card's headline score was counted, said on the card.
 *
 * `summary.avg_score_pct` averages the rows that carry no error
 * (`summary.graded_tasks` of them), and what that leaves in or out differs by
 * run. exp003's 57.30 averages all 220 rows, 23 of them tasks the judge never
 * saw (format_unmet, inference_failed, no_deliverable) at 0. exp035's 81.07
 * averages its 142 scored rows and leaves 78 out; on exp003's base it reads
 * 52.32, so the two numbers reverse once the denominators match. The 5-task
 * cards (exp036, exp043-exp046) grade the same five tasks, but each leaves a
 * different one out. A card that says neither invites a ranking its numbers do
 * not support.
 *
 * Plain JavaScript so the deploy-gating tests can import it; the types are in
 * scoreBasis.d.ts.
 */

/**
 * One line on how the card's score was counted, or `null` when the card has
 * no score or no tasks.
 *
 * @param {{ summary?: { avg_score_pct?: number | null, graded_tasks?: number, total_tasks?: number } | null,
 *           tasks?: ReadonlyArray<{ error?: unknown, reached_judge?: boolean }> | null }} grade
 * @returns {string | null}
 */
export function scoreBasisNote(grade) {
  const s = grade?.summary
  if (!s || s.avg_score_pct == null) return null
  const total = s.total_tasks
  const counted = s.graded_tasks
  if (!Number.isInteger(total) || !Number.isInteger(counted) || total <= 0) return null
  const clauses = []
  if (counted < total) clauses.push(`${total - counted} with no scored result left out`)
  const tasks = Array.isArray(grade.tasks) ? grade.tasks : []
  const zeroUnjudged = tasks.filter((t) => !t.error && t.reached_judge === false).length
  if (zeroUnjudged > 0) clauses.push(`${zeroUnjudged} the judge never saw counted as 0`)
  const base = counted === total
    ? `Average over all ${total} tasks`
    : `Average over ${counted} of ${total} tasks`
  return clauses.length ? `${base}; ${clauses.join('; ')}.` : `${base}.`
}

/**
 * Cards that grade exactly the same tasks while not all counting the same ones,
 * keyed by grade id, each with a note saying so. Cards without task rows are
 * left out, as is any group whose members all count the same tasks.
 *
 * @param {ReadonlyArray<{ id: string, tasks?: ReadonlyArray<{ task_id: string, error?: unknown }> | null }>} grades
 * @returns {Map<string, string>}
 */
export function sharedTaskSetNotes(grades) {
  const groups = new Map()
  for (const g of grades) {
    if (!Array.isArray(g.tasks) || g.tasks.length === 0) continue
    const all = g.tasks.map((t) => t.task_id).sort().join('\n')
    const counted = g.tasks.filter((t) => !t.error).map((t) => t.task_id).sort().join('\n')
    if (!groups.has(all)) groups.set(all, [])
    groups.get(all).push({ id: g.id, size: g.tasks.length, counted })
  }
  const notes = new Map()
  for (const members of groups.values()) {
    if (members.length < 2) continue
    if (new Set(members.map((m) => m.counted)).size < 2) continue
    const others = members.length - 1
    for (const m of members) {
      notes.set(
        m.id,
        `Same ${m.size} tasks as ${others} other card${others === 1 ? '' : 's'} here, but they do not all count the same ones: compare task by task, not as a ranking.`,
      )
    }
  }
  return notes
}

/**
 * Cards that grade exactly the tasks of one or more runs folded into a composed
 * card, keyed by grade id, each with a note naming those runs. exp049 and exp051
 * are Sol's runs on the tasks of gpt-6-astra's exp048 and exp050, and exp060 is
 * gpt-6.2-astra's on both sets. With exp048 and exp050 folded into exp059's card,
 * its average over 220 tasks would stand beside theirs over 20, 25 or 45 of them.
 *
 * @param {ReadonlyArray<object>} visible the cards on screen
 * @param {ReadonlyArray<object>} all every grade, the folded ones included
 * @returns {Map<string, string>}
 */
export function foldedPartnerNotes(visible, all) {
  const ids = (g) => (g?.tasks ?? []).map((t) => t.task_id)
  const notes = new Map()
  for (const owner of visible) {
    const folded = (owner.composite?.parts ?? [])
      .map(({ grade_id: id }) => all.find((g) => g.id === id))
      .filter((part) => ids(part).length > 0 && !visible.some((g) => g.id === part.id))
    for (const g of visible) {
      const left = new Set(ids(g))
      if (left.size === 0 || left.size >= owner.tasks.length) continue
      const partners = []
      for (const part of folded) {
        if (!ids(part).every((task) => left.has(task))) continue
        ids(part).forEach((task) => left.delete(task))
        partners.push(part)
      }
      if (partners.length === 0 || left.size > 0) continue
      const runs = partners.map((part) => part.experiment_id.split('_')[0]).join(' and ')
      notes.set(
        g.id,
        `Same ${g.tasks.length} tasks as ${partners[0].inference_model}'s ${runs}, now part of that model's ${owner.tasks.length}-task card. Compare task by task, not the two averages.`,
      )
    }
  }
  return notes
}
