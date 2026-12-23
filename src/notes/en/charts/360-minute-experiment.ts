import type * as korean from '../../ko/charts/360-minute-experiment'
import { englishCharts } from '../../charts/words'

/** What the charts of the note about the time limit say, in English. */
export const charts = englishCharts<typeof korean.charts>()({
  'runtime-one-pass-against-the-limit': {
    title: 'In {july}, one attempt at each task already adds up to {hours} hours',
    description: 'The {tasks} tasks stand in their fixed order, and each line adds up the time they took, one after another. By {stop} minutes, when a session stops itself, the {july} experiment has finished only {done}.',
    alt: 'Added up one after another, the times of the {tasks} tasks come to {least} and {more} minutes in the two experiments of {march}, {inMay} in the one of {may} and {inJuly} in the one of {july}. Only {july} goes past the limit of {limit} minutes, and at {stop} minutes it has finished {done} tasks.',
    caption: 'The reports keep only the time of the last attempt at each task, without the self-check, so the whole experiments took longer than this. Single sessions also differ a little from these lines: the one shut down on {day} finished its first pass in about {stopped} minutes, and the first one in {july} stopped after {tried} tasks. The models differ too: {early} in {march}, {late} in {may} and {july}.',
    labels: {
      x: 'Time for one attempt at each task, added up', y: 'Tasks finished', stop: 'Stops itself, {stop} min', limit: 'Limit, {limit} min', film: '{film} film-editing tasks: {filmMinutes} min', reached: '{done} tasks',
      half: 'First {half} tasks', all: 'All {tasks} tasks', done: 'Tasks finished by {stop} min', whole: 'Whole experiment, idle time included',
    },
    marks: { value: 'Tasks finished by {x}', name: '{all}', each: '{line}:\u00a0{y}', minutes: '{minutes} min', hours: '{hours} h', line: '{month}\u00a0{run}' },
  },
  'runtime-time-per-task-by-industry': {
    title: '{quick} of the {tasks} tasks finished within {quickMinutes} minutes',
    description: 'The time the last attempt at each task took in {run}, in {month}. Each dot is one task, and the time doubles from one vertical line to the next.',
    alt: 'The times of the last attempts at the {tasks} tasks of {run} as dots, with one row for each industry. {quick} finished within {quickMinutes} minutes, and {slow} took more than {slowMinutes}. The longest is in Information and took {minutes} minutes and {seconds} seconds.',
    caption: 'Only {slow} of these attempts took more than {slowMinutes} minutes, and the longest took {minutes}. Among the earlier attempts, which the report no longer shows, one took almost {earlier} minutes, but that is still shorter than the {spare} minutes kept to spare. The {minutes}-minute task pulls the average for Information up to {average} seconds; without it, the average is {without}. The times cover only the model writing its code and the code running, not the self-check or the step that writes down what a video shows. With only {fewest} or {most} tasks in each industry, small differences mean little.',
    labels: { line: '{quickMinutes} minutes', film: 'Film task, {minutes} min {seconds} s', shortest: 'Shortest', longest: 'Longest' },
    marks: { value: '{value}', name: '{task}. Final record: {end}', seconds: '{seconds}\u00a0s', minutes: '{minutes}\u00a0min', both: '{minutes}\u00a0min {seconds}\u00a0s', average: 'average {seconds} s' },
  },
  'runtime-first-pass-to-final-record': {
    title: 'Over half of the tasks that failed at first succeeded later',
    description: "On the left is how the first session's pass through the tasks went, and on the right is the record at the end of the experiment. The thicker a band, the more tasks; in {july} the first session ran out of time before it could run {waiting} of them.",
    alt: 'In {may}, {mayAtOnce} tasks succeeded in the first pass and {mayFailed} failed, and {maySaved} of those that failed succeeded later. In {july}, {julyAtOnce} succeeded, {julyFailed} failed and {waiting} were not run; {julySaved} of those that failed and {waitingSaved} of those not run succeeded later.',
    caption: 'The {may} side is the run we started over after fixing the time check; the run that was shut down had the same number of failures in its first pass, {mayFailed}, but it is a separate record. Of the {julyFailed} that failed in {july}, {files} failed because the sandbox could not delete its temporary files, an error we fixed in the middle of the experiment. So we cannot say that all {julySaved} came from the reruns. The two experiments ran in different environments with different tools, so this chart does not show which one is better. A success is what our program recorded, not a grade of the result.',
    labels: { first: 'First pass', end: 'At the end', failed: 'Failed', waiting: 'Not yet run', low: 'Below {pass}', mayPanel: '{may} · {mayRun}', julyPanel: '{july} · {julyRun}' },
    marks: { value: '{count} {count:task|tasks}', name: '{panel}, {through}. {share} of “{from}”' },
  },
  'runtime-same-tasks-failed-twice': {
    title: '{both} of the {failed} tasks that failed in {july} had also failed in {may}',
    description: 'Each square is one task. The solid squares are the {both} that never succeeded in either experiment, the faint ones are the {onlyMay} that failed only in {may}, and the hollow ones are the {onlyJuly} that failed only in {july}.',
    alt: 'The {tasks} tasks as squares, with one row for each industry. {both} failed in both experiments, {onlyMay} only in {may} and {onlyJuly} only in {july}. The other {neither} succeeded in both.',
    caption: "If every task had been equally likely to fail, {few} or {more} would have overlapped. In {marchRun}, run with the same model in {march}, all {both} also ended in an error or scored below {pass}. We did not use the sandbox in {may}, so the sandbox alone cannot explain them. For {cut} of the {both}, all software development tasks, it looks as if our own program cut the code short when it took it out of the model's answer. We have not checked separately why the others failed.",
    labels: { both: 'Failed both times', onlyMay: 'Failed only in {may}', onlyJuly: 'Failed only in {july}', neither: 'Succeeded both times', may: '{may}', july: '{july}' },
    marks: { value: '{state}', name: '{task}. {before}: {may}, {after}: {july}', score: 'self-check score {score}', twice: '{count} failed both times' },
  },
  'runtime-where-the-first-pass-stops': {
    title: 'If a pass is cut short, some industries lose more tasks than others',
    description: "Each small bar is one task, and tasks from the same occupation stand together in groups of five. The dashed line is task {stop}, where {july}'s first session stopped; move it to see other stopping points.",
    alt: 'The {tasks} tasks in the order they run, with one row for each industry and a dashed line after task {stop}. Behind the line are {left} tasks, and {wholesaleMissing} of them are from Wholesale trade.',
    caption: 'If the experiment had ended at task {stop} and we had used the results, Wholesale trade would be missing {wholesaleMissing} of its {wholesale} tasks and Information none. In fact the next sessions took over and ran all {tasks}. Information tasks took the longest on average, but many of them come early, so at {lower} of the {stops} possible stopping points that industry loses a smaller share of its tasks than the experiment as a whole.',
    labels: { where: 'Where it stops', back: 'Back to where {july} stopped', actual: "{july}'s first session stopped here", axis: 'Order in which the tasks run', ran: 'Tasks run', missing: 'Missing tasks', share: 'Share missing' },
    marks: {
      says: 'If it stops at task {stop}, {missing} {missing:task|tasks} at the end ({share}) will be missing.', stop: 'Task {stop}', none: 'All {count} tasks run', some: '{missing} of {count} tasks missing', all: 'All {count} tasks missing', name: '{block} ({row}), tasks {from} to {to}',
      endNone: 'all run', endSome: '{missing} of {count} missing', endAll: 'all {count} missing', each: '{row}: {end}', and: '{list}, {one}',
      alt: 'The {total} tasks in the order they run, with one row for each industry and a dashed line after task {stop}. The last {missing} {missing:task|tasks} behind it {missing:is|are} missing. By industry: {all}.',
    },
  },
})
