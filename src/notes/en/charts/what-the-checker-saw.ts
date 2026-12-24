import type * as korean from '../../ko/charts/what-the-checker-saw'
import { englishCharts } from '../../charts/words'

/**
 * The words of the charts in "The AI gave full marks. How much had it seen?".
 * One word for one thing, as in the note itself: the grader gives the points,
 * the picture check looks at a page and answers yes, partly or no.
 */
export const charts = englishCharts<typeof korean.charts>()({
  'seen-travel-plan-checks': {
    title: 'Only {looked} of {items} items came with a picture, and always of page one',
    description: 'Each square is one item of the rubric for a family travel plan. The items are sorted by what the grader was given when it awarded the points.',
    alt: 'The {items} rubric items of a travel plan as squares in three groups: {words} settled by the words alone, {both} by the words and the picture of page one, and {alone} by the picture of page one alone. {lost} items lost their points.',
    caption: 'Many items need nothing but words, so there is nothing wrong in itself with settling {words} of them that way.',
    labels: {
      words: 'Words alone', wordsNote: 'Settled by the text and numbers taken out of the file',
      both: 'Words and picture', bothNote: 'The grader read the text and got the answer about page one',
      picture: 'Picture alone', pictureNote: 'Settled by what the picture check said about page one',
      lost: 'Items that lost their points', kind: 'What the grader was given', count: 'Items', got: 'Points earned', of: 'Points possible',
      '4e690efb': 'Handed in as one PDF file', '34cf503a': 'Exactly two pages', b5f1984c: 'Seven days in order', '852f0ed7': 'A named place for each day', '259f9b04': 'At least two of the places the family wished for', c73bdaeb: 'All the places the family wished for',
      '3dcd007b': 'No place outside the Bahamas', a1d85862: 'Three or four sentences about each day', '57d137d3': 'Something the family likes to do, each day', '21d64913': 'A restaurant with its name, each day', '768250b0': 'At least one photo for each day', '5aa093f7': 'A clear title on page one',
      d31c12d5: 'Days that can be told apart at sight', a7c707e3: 'At least four kinds of activity', '8416e1f6': 'A word about beaches with fine sand', '25164a5a': 'A word about the bathing pools', '6e9d3aba': 'A word about ocean views', '5a394815': 'At least two travel times or distances', b697b52c: 'Children\'s safety, at least twice',
      '9a87aa56': 'A stop in Nassau', '2adb5bcf': 'A stop at Harbour Island', '76cf68bf': 'A stop at Eleuthera', '3d13fefa': 'A stop at Staniel Cay', '806e13e1': 'A stop at Highbourne Cay', '0caf3ca0': 'A stop at Rose Island',
      '1c1ecb46': 'Named restaurants, not just kinds of food', c9c769fb: 'No day without an activity or a restaurant', '470818f2': 'Days labeled the same way', '5193c3c9': 'Title in the middle of the header, page one', d093036e: 'Title in the middle of the header, page two', '3b79f8f5': 'Subtitle in the header, page one', '27efd8af': 'Subtitle in the header, page two',
      cdebeea0: 'Pictures that fit the Bahamas', '63ba568c': 'At least one photo for each day', c87f4e3d: 'No watermark on the pictures', fc679e70: 'Picture sources that are free to use', '01713585': 'Title on top of the header picture', '5d624a82': 'A header picture that fits the sea', '3fed7820': 'The overall look',
    },
    marks: { value: '{got} of {of} {of:point|points}', name: '{what} · {cause}' },
  },
  'seen-pages-of-every-file': {
    title: 'The picture check saw {files} of {pages} pages, the first of each file',
    description: 'Each column is one file that went through the picture check, and each small cell is a page. The check was shown only the bottom cell, page one, but again for every item that needed it, which makes {looks} looks in all.',
    alt: 'The pages of {files} files by kind, from short to long. There are {pages} pages in all and {most} in the longest file, but the picture check saw only the first page of each. {single} files have a single page.',
    caption: 'The grader could still read the words on the pages that were not shown. For Excel, a page is a page of the printout. The numbers for more pages are worked out from the page counts; no grading was ever done that way. Another {unseen} files with pages were never looked at as a picture and are not drawn here.',
    labels: {
      pdf: 'PDF', xlsx: 'Excel', docx: 'Word', pptx: 'PowerPoint', files: '{files} files', pages: '{pages} pages', seen: 'Shown as a picture', rest: 'Not shown', axis: 'Pages',
      slide: 'If more pages of each file were shown', back: 'Back to the one page it was', kind: 'Kind of file', fileCount: 'Files', pageCount: 'Pages', shown: 'Pages shown', whole: 'Files seen whole', longest: 'Longest file',
    },
    marks: { value: '{shown} of {pages} {pages:page|pages}', name: '{group} · {task}', tallest: '{pages} pages', files: '{count} files', pages: '{count} pages', says: 'With up to {shown} {shown:page|pages} shown, {whole} of {files} files are seen whole, and it takes {looks} looks.' },
  },
  'seen-first-look-and-mark': {
    title: 'Of {no} items that got a "no" from page one, {some} still earned points',
    description: 'These are the {items} items that were answered with a picture of one document. In the middle is what the picture check said after seeing page one, and on the right the points given by the grader, which could also read the words.',
    alt: 'Bands lead from the answers of the picture check to the points. The {single} items on documents of one page have no answer "no." Of the {longer} items on longer documents {no} got a "no," and of these {full} earned full points, {part} a part and {none} got {zero}.',
    caption: 'Where an item earned points after a "no," it was mostly because the text of the file said so, and not because anyone looked at the chart or the picture. Items answered with several files are left out. There it did say "no" about single pages, when the thing was in another of the files. Videos and picture files are left out too; on the {pictures} picture files, which it saw whole, it said "no" {pictureNo} times out of {pictureLooks}.',
    labels: { single: 'Documents of one page', longer: 'Longer documents', answer: 'Answer of the picture check', points: 'Points for the item', yes: 'Yes', partly: 'Partly', no: 'No', full: 'Full points', part: 'Some points', none: '{zero} points', document: 'Document', count: 'Items' },
    marks: { value: '{count} {count:item|items}', name: '{through}' },
  },
  'seen-how-sure-it-was': {
    title: 'Not told it saw only page one, the picture check was {fileMiddle}% sure',
    description: 'Each dot is one "no" on an item about a single file, placed by how sure the picture check said it was. Documents with more pages are above the scale, videos below.',
    alt: 'How sure the picture check said it was when it answered no on an item about a single file. Of {files} answers on longer documents {surest} stand at {fileMiddle}%. The {films} answers on videos are spread out, with a middle value of {filmMiddle}%.',
    caption: 'Only with a video does our program say that the check is seeing just a part, and that it should be less sure where it cannot be certain. The questions about the two differ as well, so the message need not be the only reason. How sure it was is a number the model wrote down, not the chance of being right.',
    labels: { files: 'Longer documents', films: 'Videos', axis: 'How sure it said it was (%)', sure: 'How sure (%)' },
    marks: { value: '{sure}% sure', name: '{series} · {task}' },
  },
  'seen-stills-of-a-film': {
    title: 'On {wrong} of the ad\'s {stills} stills, the text does not fit the printed time',
    description: 'Each band is a video the AI made, and the numbers in it are ours: they count the texts that appear on screen one after the other. The boxes below are the stills the picture check was given, and the lines lead to the moment each picture really comes from.',
    alt: 'Two videos as bands, with lines to the {stills} stills taken from each. In the {seconds}-second ad, {wrong} stills show another text than the one that was on screen at the printed time. In the {shotSeconds}-second video, all {stills} are the opening picture.',
    caption: 'The file of the ad holds a full picture every {every} seconds, and the video below only one, at the very start. These moments, and the times at which the texts change, come from the notes and scripts the AI left; we have not measured the finished videos picture by picture. The number {whole} is the closing line once both halves of it are there, and a dash means no text. The other {others} videos are not drawn, because we do not know how often they hold a full picture.',
    labels: {
      ad: 'An ad of {seconds} seconds', adEnd: 'nothing later than {last} s', shot: 'A person vanishes, {shotSeconds} seconds', shotEnd: 'gone at {vanishes} s', before: 'The person is there', after: 'Gone', none: '–',
      fits: 'Same text as on screen at the printed time', misses: 'Not the same', full: 'The file holds a full picture here',
      film: 'Video', printed: 'Printed time', shown: 'Real time', still: 'Text on the still', screen: 'Text on screen then', adName: 'The ad', shotName: 'The vanishing', nothing: 'none', first: 'opening picture',
    },
    marks: { second: '{at} s', value: 'Really from second {shown}', fits: 'Labeled {printed} s. It shows text {still}, as the screen did then', misses: 'Labeled {printed} s. It shows text {still}, but the screen showed {screen} then', blank: 'Labeled {printed} s. No text, as on the screen then', late: 'Labeled {printed} s. No text, but the screen showed {screen} then', early: 'Labeled {printed} s. It shows text {still}, but the screen had none then', shot: 'Labeled {printed} s. Every still is the opening picture' },
  },
  'seen-how-far-a-mark-could-move': {
    title: 'The average could fall by {down} points, and one task by {most}',
    description: 'The filled dot is the grade a task got. The ring is the grade it would have if the items counted here had gone the other way, so that points earned become {zero} and a {zero} becomes full points. {drawn} tasks are drawn, {twice} of them in both groups.',
    alt: 'The grades of {drawn} tasks, each joined to the grade it would have if the items counted here had gone the other way. {falls} could fall and {rises} could rise. The one that moves most falls by {most} points.',
    caption: 'The upper {falls} tasks hold {given} items about a chart or a picture that earned points without anyone seeing it. The lower {rises} hold {refused} items that got {zero} points for something that was not shown. The items that earned points unseen may well be right, so the rings are not a forecast. Videos are left out, and so are items about files that our program never passed on to the grader.',
    labels: {
      now: 'Grade it got', other: 'If it had gone the other way', difference: 'Change', falls: 'With items that earned points unseen', rises: 'With items that got {zero} for something not shown', row: 'Task', items: 'Items',
      '2ea2e5b5': 'Work-time slides', '9e39df84': 'Production sheet', a69be28f: 'Jeans sales', '99ac6944': 'In-ear monitors', f1be6436: 'Conference trip', '552b7dd0': 'Inventory report', ab81b076: 'Parts check-in', be830ca0: 'Warehouse rates', '61b0946a': 'Surgery training', '8077e700': 'Steel hardening',
      '1d4672c8': 'Stock indices', '45c6237b': 'Resort shop', '4d61a19a': 'Meat promotion', '3c19c6d1': 'Monthly report', '46fc494e': 'Heat shield', e14e32ba: 'New York delis', fe0d3941: 'Blood test slides', '46bc7238': 'Lease flyer', a46d5cd2: 'Surveillance', '46b34f78': 'Energy memo', aa071045: 'Rental damage',
    },
    marks: { value: '{from} → {to}', name: '{row} · {note}', items: '{count} {count:item|items}' },
  },
  'seen-making-and-checking-time': {
    title: 'In {longer} of {tasks} tasks, grading took longer than making the files',
    description: 'Each dot is one task. Left to right is how long the AI took to make the files, bottom to top how long it took to grade them, and above the dashed line grading took longer.',
    alt: 'The {tasks} tasks by the time it took to make the files and the time it took to grade them. {longer} lie above the dashed line on which both are the same. The middle values are {making} minutes for making and {checking} for grading.',
    caption: 'The middle values are {making} minutes for making the files and {checking} for grading them. Grading was the longer part in {fewLonger} of the {fewTasks} tasks with {few} items or fewer, and in {manyLonger} of the {manyTasks} with {many} or more. For the {again} tasks that broke off and were solved again, only the second attempt is counted.',
    labels: { making: 'Making the files (minutes)', checking: 'Grading them (minutes)', few: '{few} items or fewer', middle: 'In between', many: '{many} items or more', plan: 'Travel plan', slowestCheck: 'Longest grading', slowestMaking: 'Longest making' },
    marks: { value: 'Making {x} min, grading {y} min', name: '{task} · {items} items' },
  },
})
