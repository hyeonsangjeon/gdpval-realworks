import type * as korean from '../../ko/charts/from-audio-to-multimodal-sandbox'
import { englishCharts } from '../../charts/words'

/** What the four tasks with sound files are called, in every chart of this note. */
const SOUND_TASKS = {
  '38889c3b': 'New track for drums',
  'ff85ee58': 'Re-sync a saxophone',
  '4b894ae3': 'Fix wrong bass notes',
  '75401f7c': 'Promotional video',
} as const

/** The other tasks of the Information industry. */
const OTHER_TASKS = {
  'c94452e4': '{short}-second commercial',
  'e222075d': '{long}-second commercial',
  'a941b6d8': 'Visual-effects shot',
  'e4f664ea': 'Short film script',
  'ec2fccc9': 'NFT photo article',
  '5d0feb24': 'Edit a science story',
  '6241e678': 'Production schedule',
  'a079d38f': 'Video budget',
  '3a4c347c': 'Asia season plan',
  '3baa0009': 'World economy story',
  '401a07f1': 'Science editorial',
  '60221cd0': 'Election explainer',
  '6974adea': 'Cow tracking story',
  'afe56d05': 'Risky reporting guide',
  'e14e32ba': 'New York deli research',
  'ef8719da': 'Story pitch',
  '99ac6944': 'Stage sound gear',
  '8c8fc328': 'Nature film script',
  '9a8c8e28': 'Web accessibility guide',
  'b1a79ce1': 'Mood board',
  'f9a1c16c': 'Stage plot',
} as const

export const charts = englishCharts<typeof korean.charts>()({
  'perception-input-files': {
    title: 'Only {both} of the {tasks} tasks come with audio or video files',
    description: 'Each square is one task, and its color shows what kind of reference files it comes with. In {month}, our program pulled the text out of documents and spreadsheets for the model, but gave only the width and height of pictures and only the name and size of audio and video.',
    alt: 'Of the {tasks} tasks, {sound} come with audio, {video} with video, and {other} with pictures, archives and the like. {documents} come with documents and spreadsheets only, and {none} without any files. All the tasks with audio or video are in the row of the Information industry.',
    caption: 'In {unread} tasks, at least one file was of a kind that our program could not turn into text. The {sound} tasks with audio and the {video} with video are all in the Information industry. One of the audio tasks, the promotional video, also comes with video clips, packed in an archive. Long documents were shown only in part, and where a task had many files, the last ones could be left out. The model could still write code to open a file by itself.',
    labels: {
      sound: 'Audio', video: 'Video', other: 'Pictures, archives and the like', documents: 'Documents and spreadsheets only', none: 'No files',
      soundKey: '{sound} tasks with audio files', videoKey: '{video} {video:task|tasks} with video files', otherKey: '{other} tasks with pictures, archives and the like', documentsKey: '{documents} tasks with documents and spreadsheets only', noneKey: '{none} tasks without files',
    },
    marks: { value: '{state}', name: '{task}' },
  },

  'perception-sound-scores': {
    title: 'Three audio tasks scored higher even before the listening model',
    description: 'The {tasks} tasks with audio files were part of {runs} experiments from {first} to {last}, and the height of a dot is the self-check score, out of {best}. The upright band is {tools}, when we had installed the audio tools but had no listening model yet.',
    alt: 'Before {tools}, the averages were {drumsBefore} for the drums, {saxBefore} for the saxophone, {bassBefore} for the bass and {filmBefore} for the promotional video. In {tools}, the first three all scored {six}. After it, the averages were {drumsAfter}, {saxAfter}, {bassAfter} and {filmAfter}.',
    caption: 'All three scored {six} in {tools}, and {six} again in {listening}, after we added the listening model. Before that, the drum task had scored {lower} or {higher} three times, but the saxophone and bass tasks had never scored above {most}. The promotional video, which has to be a finished video, did not go up in these two, and its average rose only a little, from {filmBefore} to {filmAfter}. The self-check cannot hear, so a higher score mostly means that an audio file was now there, and we cannot tell whether it sounds right. Other things besides the tools changed in {tools} as well (see the next chart), and after {listening} some of the experiments used other models.',
    labels: {
      ...SOUND_TASKS,
      before: 'Before the audio tools', azure: 'Before the audio tools, run in Azure', only: 'Audio tools only', after: 'Audio tools and listening model', average: 'Average before and after {tools}', line: 'Pass mark {pass}', kind: 'What was added',
      drumsNote: 'asks for audio · average {drumsBefore} → {drumsAfter}', saxNote: 'asks for audio · average {saxBefore} → {saxAfter}', bassNote: 'asks for audio · average {bassBefore} → {bassAfter}', filmNote: 'asks for a video · average {filmBefore} → {filmAfter}', nothing: 'Nothing yet', nothingAzure: 'Nothing yet (Azure)', toolsAlone: 'Audio tools', toolsAndModel: 'Tools and listening model',
    },
    marks: { value: 'Self-check: {value}', name: '{panel} · {run} ({note}), {day}' },
  },

  'perception-dropped-files': {
    title: 'The three biggest gains were in tasks whose files we used to throw away',
    description: 'Until just before we ran {tools}, our program kept only {kinds} kinds of the files the model made, such as Excel, Word and PDF, and silently threw away audio and video files. Each dot is one task and shows how far its average self-check score moved between the {before} runs before the fix and the {after} after it that put every task through {model} on our server.',
    alt: 'For {within} of the {tasks} tasks, the average moved by no more than {near} point. The {top} that rose most went up by {least} to {highest} points, and all of them ask for a kind of file our program used to throw away. The next one went up by {fourth}.',
    caption: "The colored dots are the {nine} tasks whose GDPval rubric asks for such a file. The {top} at the far right went up by {least} to {highest} points, while none of the {film} video tasks went up by more than {filmMost}. What the model's code printed is on record for {recorded} of the {before} runs before the fix, and there it said {yamlLost} times for the API file, {bassLost} times for the bass and {saxLost} {saxLost:time|times} for the saxophone that it had made such a file, but none was kept. We installed the audio tools and raised the memory limit at the same time, so we cannot tell what helped the audio tasks. The listening model was on in {listened} of the {after} runs after the fix, but {tools} alone, run before it was added, has the same top {top}.",
    labels: {
      ...SOUND_TASKS, ...OTHER_TASKS,
      '2c249e0f': 'API design for robots', 'c7d83f01': 'Notebook that prices options', '5e2b6aab': 'Drawings and models of a machine part',
      asked: '{nine} tasks that ask for a file we used to throw away', rest: 'The other {others} tasks ({left} with no score on one side are left out)', fell: 'Score fell', rose: 'Score rose', axis: 'Change in the average self-check score (points)',
      yaml: 'API file (.yaml)', bass: 'Bass (.wav)', saxophone: 'Saxophone (.wav)', notebook: 'Python notebook (.ipynb)', drums: 'New track for drums (.zip was kept)',
      kind: 'Kind we threw away', first: 'Average before', then: 'Average after', change: 'Change',
    },
    marks: { value: '{value} points', name: '{task} · average {from} → {to}', kind: '.{kind}' },
  },

  'perception-video-stuck': {
    title: 'In all {runs} runs, {fewest} or more of the {film} video tasks stopped or scored below {pass}',
    description: 'These are the self-check scores of the {tasks} Information industry tasks in {runs} experiments, from {tools}, when we installed the tools, to {last}. Rows are tasks and columns are experiments in the order of their dates, and a cross means that the task stopped with an error and has no score.',
    alt: 'The {film} tasks that ask for a finished video scored {pass} or more in {filmPassed} of {filmTries} tries, those that ask for finished audio in {audioPassed} of {audioTries}, and those that ask for documents or pictures in {documentsPassed} of {documentsTries}.',
    caption: "The video tasks scored {pass} or more in {filmPassed} of {filmTries} tries, the audio tasks in {audioPassed} of {audioTries}, and the tasks that ask for documents or pictures in {documentsPassed} of {documentsTries}. This may not be the model's doing alone. In the {server} experiments on our server, the standard guidance our program adds to every task said not to make any video; only {sandboxRun}, in the sandbox, did not say so. Of the {stopped} times a video task stopped with an error, {moviepy} were because the installed version of MoviePy did not fit the model's code, and {memory} because memory ran out. The experiments did not all have the same model and settings, the self-check sees audio and video only as a name and a size, and a blank means that the task was not part of that experiment.",
    labels: {
      ...SOUND_TASKS, ...OTHER_TASKS,
      high: '{pass} or more', low: 'Below {pass}', film: 'Asks for a finished video', audio: 'Asks for finished audio', documents: 'Asks for documents or pictures',
      filmEnd: '{pass} or more: {filmPassed} of {filmTries}', audioEnd: '{pass} or more: {audioPassed} of {audioTries}', documentsEnd: '{pass} or more: {documentsPassed} of {documentsTries}', count: '{pass} or more',
    },
    marks: { value: '{value}', name: '{row} · {column}', score: 'Score {score}', column: '{run} ({model}), {day}', count: '{passed}/{tries}' },
  },

  'perception-same-rule': {
    title: 'Counting only scores of {pass} or more, the successes are {highA}, {highB} and {highC}',
    description: 'Each square is one of the {tasks} Information industry tasks. We held all three experiments to the same rule: a self-check score of {pass} or more.',
    alt: 'The tasks recorded as a success are {recordedA} in {first}, {recordedB} in {second} and {recordedC} in {third}. Counting only scores of {pass} or more, they are {highA}, {highB} and {highC}.',
    caption: 'In each of the two {march} experiments, {low} tasks were recorded as a success even though they scored below {pass}. In {july}, tasks like that were not recorded as a success and were run again. That does not mean that {third} did better. It used a different model, and at least {againC} of its tasks were rerun, compared with {againA} in {first} and {againB} in {second}.',
    labels: {
      ...SOUND_TASKS, ...OTHER_TASKS,
      firstName: '{first} ({march})', secondName: '{second} ({march})', thirdName: '{third} ({july})',
      firstNote: 'Recorded successes {recordedA}', secondNote: 'Recorded successes {recordedB}', thirdNote: 'Recorded successes {recordedC}',
      firstFoot: '{pass} or more: {highA}', secondFoot: '{pass} or more: {highB}', thirdFoot: '{pass} or more: {highC}',
      high: '{pass} or more', low: 'Below {pass}, recorded as a success', recorded: 'Tasks recorded as a success', highAll: 'Tasks that scored {pass} or more',
    },
    marks: { value: '{state}{score}', name: '{task} · {grid}', score: ' (score {score})', cell: '{score}, {state}' },
  },

  'perception-what-it-heard': {
    title: 'The listening model put the end of all {files} sound files too early',
    description: 'On {day}, {year}, we played the {files} audio files from these tasks to the same model, {listener}, and asked what each sound was and when it ended. The bars are the real loudness, measured every {block} seconds, and the upright line is when the model said the sound ended.',
    alt: 'The {files} sound files drawn along a time axis. For all {files}, the model said that the sound ended earlier than it did, and it named {filesRight} of them correctly. For all {silent} silent clips of {block} seconds, it gave an end later than the real one.',
    caption: 'The model chose from {choices} names and got {filesRight} of the {files} files right. Counting the {clip}-second clips of other tasks\' sounds that we played alongside them, it named {right} of {answers} correctly but put the end too early all {answers} times. It also said that it could hear all {silent} of the silent {block}-second clips, and gave them an end later than the real one. This was a single test with new copies of the files and new instructions, so we still do not know what the model answered in the {march} and {july} experiments.',
    labels: {
      ...SOUND_TASKS,
      'drums': 'Drums', 'band-with-saxophone': 'Band with saxophone', 'saxophone': 'Saxophone', 'band-without-saxophone': 'Band without saxophone', 'organ': 'Organ', 'guitars': 'Acoustic guitars', 'band': 'Full band mix', 'bass': 'Bass', 'rock': 'Rock music',
      heard: 'Up to the end the model gave', rest: 'Sound that was still left after it', claim: 'When the model said the sound ended', wrong: 'File the model named wrong', silence: '{silent} silent {block}-second clips',
      sound: 'Sound', length: 'Real length', said: 'End the model gave', named: 'Name it chose', verdict: 'Right or wrong', right: 'Right', missed: 'Wrong',
    },
    marks: {
      value: 'Model {said} · real {real}', name: '{sound} · {group} · name it chose: {named}', silent: 'Silent clip · name it chose: {named}',
      end: 'model {said} · real {real}', asked: '{group} (asked twice)', twice: '{one}, {other}', range: '{from} to {to}', minutes: '{at} min', clip: '{sound} ({seconds}-second clip)', nothing: 'Silence ({seconds}-second clip)',
    },
  },
})
