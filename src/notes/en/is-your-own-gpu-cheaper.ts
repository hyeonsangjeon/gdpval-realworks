import type { NoteWords } from '../wording'

/** "Is it cheaper to run a small model yourself?", in English. The Korean, with the links and citations, is in `../ko/is-your-own-gpu-cheaper.ts`. */
export const article: NoteWords<'is-your-own-gpu-cheaper'> = {
  dek: 'Would it cost less to run a small AI model on a rented GPU than to pay a company every time you use its model? We timed one on exam questions. With the same model on the same GPU, the price differed by up to 12 times, depending on how the questions were handed over. This note sets it beside 11 paid services, by price and by right answers, and then counts the hours in which the GPU has nothing to do.',
  background: [
    'There are two ways to have an AI answer a pile of questions. You can send them to a model that another company runs, and pay for what you use. In this note, a paid service like that is called an API. What you use is counted in tokens: a token is the unit in which AI services count text and charge for it. Or you can download a small model that is free to use and run it yourself on a rented GPU, the kind of chip that AI models run on. Then you pay for the hours you rent, however many questions get answered.',
    'In November 2026 we did both, with questions from Korean licensing exams for health professions. The model we ran ourselves was Mi:dm 2.0 Base, an open Korean model by KT. With 11.5 billion parameters, the numbers a model learns in training, it is on the small side. We trained it further on 3,401 questions from 2012 to 2020 and then ran it on one rented NVIDIA H100 GPU, a machine with a public list price of $6.98 an hour on Azure. For the paid side we used 11 APIs, among them GPT-6 Luna and llama-4-maverick.',
    'Both sides got the same 3,009 past questions, from 2022 to 2024. Each has 5 options to choose from, so there is no doubt about what counts as right. The model we trained is not meant for medical advice. The questions may not be used commercially (CC BY-NC 2.0), so only totals appear here.',
    'Every amount in this note is worked out from recorded use and public list prices. None of it comes from a bill. Most notes on this site are about a set of 220 work tasks, but this one comes from a separate experiment. We presented most of it at PyTorch Day Korea on November 21.',
  ],
  origin: ['How much reasoning does a short answer need?'],
  thesis: 'On a rented GPU, our small model answered 1,000 questions for 1.1 cents when it got them all at once, less than any of the 11 paid APIs, and for 4.9 to 13.7 cents through a server that answers them as they come in. But both prices assume a GPU that is never idle; one that simply stays on all day needs about 2 million questions a day to match the cheapest API that got more than 95% right (8.4 cents), and 10 of the APIs got more answers right. The server prices were measured only once each, and our own setup may have made them higher than they need to be.',
  sections: [
    {
      label: 'Price',
      heading: 'An hour costs the same however many answers it buys',
      paragraphs: [
        'You pay for a GPU by the hour, so the price of one answer depends on how many answers you get out of that time. A long answer of 128 tokens took 1.1 seconds. But when we asked for 256 of them at once, all were finished after 4.3 seconds. A GPU can work on many questions together, and with only one it has a lot of power left over.',
        'We handed over the exam questions in four ways. The first three go through a server, a program that keeps the model loaded and answers questions as they come in (we used one called vLLM). The first way is to send one question, wait for the answer and then send the next. In the second, the beginning that all questions share is also read only once (prefix caching). For each question, 81% of what the model reads is the same standing text and instructions, so the server stores its work on that part and uses it again. In vLLM this is on from the start; for the first way we had switched it off. The third way also keeps 8 questions under way: as soon as one is answered, the next is sent. The fourth has no server at all. It hands the model all 3,009 questions at once, and the shared beginning is again read only once.',
        'With each change, the price of 1,000 questions fell: from 13.7 cents to 9.1, to 4.9 and finally to 1.1. From first to last that is a factor of 12, and compared with one question at a time at the default setting of vLLM (9.1 cents) it is still a factor of 8. The model and the GPU were the same throughout, so nobody can say what a model costs to run without saying how it is run. The last step alone cut the price to less than a quarter, and the third section looks into why.',
        'Some things are not in these prices. Loading the model onto the GPU took 22 seconds, and with that included, the price of answering all 3,009 questions at once would more than double. The extra training (24 minutes of the GPU, or $2.83 at the list price), storage and the time of the people who run it are missing, too. Above all, these prices assume that the GPU never waits. The last section puts the waiting in.',
      ],
    },
    {
      label: 'First measurement',
      heading: 'At first we kept sending questions the server had already seen',
      paragraphs: [
        'Does a smaller model cost less to run? To find out, we compressed ours. The numbers it has learned were stored less exactly (INT4), which took the files from 21.5 GiB down to 7.2 GiB. When we first timed it on the server, on November 11, the compressed copy seemed to handle more questions than the original. But when we handed over all 3,009 questions in one go, without a server, the original needed 17 seconds and the compressed copy 266. The two results did not fit together.',
        'The first measurement was the one at fault. We had tried 1, 8, 32 and 64 questions at a time, and each time we had sent the same 256 questions again. The server stores what it has read, so it can answer a question it has seen before with almost no reading. And reading is exactly what the compressed copy is slow at. By storing the text for it, we had hidden its weak spot. In the chart below, the two models look more and more alike as more of the text is stored.',
        'On November 14 we measured the server again, with new questions at every step and with the shared beginning read once or every time. The compressed copy cost more than the original in all 8 conditions, as it had with everything at once: from 2.8 to 15.4 times as much. It also got fewer questions right, 2,090 of the 3,009 instead of 2,176. In the published records, the only time it finished its answers sooner was with long answers, no more than 4 at a time. We tried one storage format on one kind of GPU, and another format may turn out differently.',
      ],
    },
    {
      label: 'The queue',
      heading: 'Past 8 questions at a time, only the queue got longer',
      paragraphs: [
        'In a service that many people use, questions arrive in bunches. To see how many are best sent together, we gave the original model 1, 8, 32 and 64 at a time, with the shared beginning read only once. The price was lowest at 8, with 4.9 cents per 1,000 questions, and sending more did not bring it down any further. It only made the answers late. We had decided beforehand to call an answer late if its first word took more than 1 second or the whole of it more than 2. At 64 at a time, all 256 answers were late.',
        'This was not the limit of the GPU. Without a server, the same GPU answered 174 questions a second. Through the server it stayed between 33 and 39, even with 8 or more at a time. The compressed copy was different: 11.1 questions a second at its best on the server, and 11.3 with everything at once, which is nearly the same. So the slow model lost nothing by going through the server. Only the fast one was held back somewhere.',
        'To find out where, you can take away what the models have to read. We happened to have a record of just that. In the measurement with long answers on November 11, the whole questions were already stored, so neither model had much left to read. Even so, with 64 at a time, the questions near the end of the queue waited almost 2 seconds for their first word.',
        'Two models that differ a lot in speed made the questions near the end wait almost equally long, so the queue seems to form in front of the model. That may also be why the last of the four ways in the first section, which used no server, was so much cheaper. Divided by the number sent at a time, the wait near the end comes to about 0.03 seconds for each question, which lets 33 to 36 pass in 1 second. The speeds we had seen on the server, 33 to 39, are close to that, but the 39 at 8 at a time is above it, and with everything read every time the server managed only 26. The reading counts, too, so the queue does not explain everything. We did not measure whether it comes from the server program or from our own test program, which opened a new connection for every request. So read the prices through the server as those of our setup. With another setup they may be lower. That 8 at a time is cheapest also holds only for short answers; with long ones, the price kept falling all the way to 64.',
      ],
    },
    {
      label: 'Paid APIs',
      heading: '10 APIs got more right than our model',
      paragraphs: [
        'On November 12 we gave the same 3,009 questions to 11 paid APIs, once each. The first chart of this note shows the result. We left every setting at its default and only capped each answer at 2,048 tokens. These models are either much larger than ours, or their makers have not said how large they are, so this is no contest between equals.',
        'Our model got 2,176 questions right, or 72%. Of the 11 APIs, 10 got more, up to 2,960 (98%). Which side is cheaper depends on how we run ours. If we send one question at a time and have everything read every time (13.7 cents), 3 APIs cost less and still got more right: GPT-6 Luna, deepseek-v4-1-flash and llama-4-maverick. If we send 8 at a time and have the shared beginning read once (4.9 cents), only GPT-5.4-nano costs less (4.6 cents), and it got fewer right. But llama-4-maverick is at 5.1 cents, and we timed our side only once, so these three prices cannot really be told apart. If we hand over everything at once without a server (1.1 cents), ours is the cheapest.',
        'Some questions got no answer at all. The APIs have a content filter, which is meant to stop harmful material. When it stepped in, an error came back instead of an answer, and that happened 7 to 10 times with each model. In all it was 11 different questions, and our model got all 11 right. Whether such a filter is needed is another matter. These questions count as wrong in this note and are left out in [[does-more-thinking-help|the note on thinking time]].',
      ],
      callout: 'Correction: the column this note grew out of explained the factor of 12 by two things, how many questions were handled together and the reuse of the shared beginning. For this note, AI assistants read the records and counted the numbers again, and the records do not say that much. The last step, which cuts the price to less than a quarter, also takes the server away, and with the server a queue seems to form in front of the model. The column also said that only one API is cheaper than ours at 8 questions at a time. It should have added that the next one costs only 3% more than ours.',
    },
    {
      label: 'Training',
      heading: 'New ways of training did not close the gap to the APIs',
      paragraphs: [
        'Could our model catch up with the APIs if we trained it more? Of the 10 that got more right, even the nearest is 110 of the 3,009 questions ahead (3.7 percentage points). The first training had helped a lot: from 1,904 right answers before it to 2,176 after, at the same price per question. So on November 13 we tried 6 other ways of training (see the chart below). In one, the model went through all the training questions in four rounds instead of two; in others, we also shuffled the answer options or changed how far the model is corrected at each step.',
        'We compared each of the new models with our present one on 1,059 questions from 2021 that had not been used for training. A score moves even when the method stays the same, so we did one more training in which only the seed changed. The seed is a number that settles whatever is left to chance in training, such as the order in which the questions are shown. We decided to speak of an improvement only if a model gained at least 22 questions and chance could hardly explain the difference.',
        'Changing only the seed changed the result of 108 questions and added 14 right answers. The 6 other ways ended between 11 fewer and 14 more (1.3 percentage points). None of them reached the bar, and none gained more than the new seed had. But since each was tried only once, this does not show that the 6 are useless, either.',
      ],
    },
    {
      label: 'Idle hours',
      heading: 'What it costs once the idle hours are counted',
      paragraphs: [
        'So far we have assumed a GPU that is never idle. In a real service nobody knows when the next question will come, so the server has to stay on, and it costs money through the night when nobody asks anything. One H100 left on all day comes to $167.52. Even if 100,000 questions arrive that day, a little over one a second, 1,000 of them cost $1.68. At the fastest speed we measured on the server, the GPU is then at work for only about 42 minutes.',
        'GPT-6 Luna is the cheapest API that got more than 95% right. To match its price, the GPU needs about 2 million questions a day, which means 23 every second, day and night. On a machine that can be taken back at any time ($3.54 an hour), about 1 million will do. Even then, GPT-6 Luna gets 96% right and our model 72%. The calculation is simply the price of a day divided by the number of questions, so it stays the same even if we timed the server wrongly. But even at the fastest speed we measured on the server, one GPU can take no more than about 3.39 million questions a day. APIs, too, may charge other rates for work sent in batches; we compared with the ordinary rate only.',
        'So here is our answer to the question in the title. If questions trickle in and people wait for the answers, 10 of the 11 APIs are cheaper even at 100,000 questions a day. But we did not compare how long the answers take, because the conditions differed. The times recorded for the APIs include the way over the network: with the 4 APIs that got more than 95% right, only 3 to 10% of the answers came within the 2 seconds we had set as our mark, and with the other 7 it was 65 to 91%.',
        'A small model gets cheap when work is collected and handed over all at once. At the speed we measured that way, 100,000 questions take about 10 minutes, loading included. Give the machine back right after that, and you pay $1.16 instead of $167.52. The time it takes to get a rented machine started and to install the programs is not included. And nearly three in ten of those cheap answers are wrong, so first decide whether the job can live with that. If you are thinking of running a model yourself, here are 5 things we would do first, drawn from what happened to us.',
      ],
      points: [
        'Count how many questions come in per day. For a GPU that stays on all day, divide the price of the day by that number.',
        'Collect the work that can wait, hand it over all at once, and give the machine back when it is done.',
        'Measure speed with questions the server has never seen, and with answers as long as the ones you need. Time the model without the server as well. If it is much faster that way, something other than the model may be holding it back.',
        'If people wait for the answers, decide how many seconds still count as in time before you compare prices.',
        'Before you say that new training has raised the score, train once more and change nothing but the seed.',
      ],
    },
  ],
  evidence: {
    'at-once': {
      label: 'All 3,009 questions answered at once',
      detail: 'The time taken, 17.27 seconds (wall_seconds), the 22 seconds it took to load the model, the 2,176 right answers and the list price of the GPU per hour. The questions went straight to the model, without a server. The file also says for each question whether the answer was right, so it can be compared with other models one by one.',
    },
    apis: {
      label: 'The 11 paid APIs beside our model',
      detail: 'The share of right answers and the price of 1,000 questions for each model. Further down, under pairs, is how many questions only our model got right and how many only the API did. The records for single questions are in the eval_managed files in the same folder, with the seconds until each answer came (latency_s). They were timed with 12 to 32 questions under way at a time, depending on the model.',
    },
    'server-original': {
      label: 'The server, reading the shared beginning once',
      detail: 'The same questions in the same order as in the measurement that read everything every time, with the reuse of the beginning left on. That vLLM has it on from the start is in line 23 of docs/talk/03_vllm_serving_en.md. The lines given here have the speeds for 1, 8, 32 and 64 at a time. The marks for "in time" (sla_ttft_s of 1 second, sla_e2e_s of 2) are in this file, too.',
    },
    'server-every-time': {
      label: 'The server, reading everything every time',
      detail: 'The record of November 14, with questions from 2021 sent 1, 8, 32 and 64 at a time. It has the questions handled per second (request_throughput_rps), the waiting times and the number of answers in time (goodput). The highest price, 13.7 cents, comes from the speed in line 43.',
    },
    'day-price': {
      label: 'The calculation for a GPU that stays on all day',
      detail: 'The formula, which divides the price of a day by the number of questions, and a table with the questions a day at which each API costs the same. The price of a GPU that can be taken back at any time (Spot) stands beside it. Nothing new was measured for it, and it assumes that questions come in evenly around the clock.',
    },
    'stored-questions': {
      label: 'The measurement with whole questions stored',
      detail: 'The original model writing long answers on November 11. For 1, 8, 32 and 64 questions at a time it has the time until the first word (ttft_s), as the middle value (p50) and as the time within which 99 of 100 came (p99). The record of the compressed copy is a file of the same form whose name begins with online_B_int4_ptq_decode128.',
    },
    together: {
      label: 'From 1 to 256 long answers at once',
      detail: 'The time until all answers of 128 tokens were finished (elapsed_s), without a server. The times of the compressed copy are in the bench_B_int4_ptq file. Up to 4 at once, it is the faster one.',
    },
    'shared-beginning': {
      label: 'How much every question has in common',
      detail: 'The model reads 653.3 tokens for a question on average, and the first 530 are the same every time: standing text that comes with the model, the date and the instructions for the exam.',
    },
    setup: {
      label: 'The model, the questions, the instructions and the machine',
      detail: 'Which model it is, which questions it was trained on, the instructions it got, how right answers were counted, and the versions of the GPU and the programs. It also says that this is not a model for medical advice.',
    },
    'question-set': {
      label: 'The exam questions, KorMedMCQA',
      detail: 'A public collection of past questions from the licensing exams for doctors, nurses, pharmacists and dentists in Korea (Kweon et al., 2024). Its license does not allow commercial use (CC BY-NC 2.0), so no question is shown in this note.',
    },
    'first-training': {
      label: 'The record of the extra training',
      detail: 'The time it took to train the model further on 3,401 questions, 1,457.6 seconds (train_seconds). We multiplied it by the list price of the GPU.',
    },
    sizes: {
      label: 'File sizes before and after compressing',
      detail: 'The original has 21.506 GiB and the compressed copy 7.1952 GiB. The only storage format we tried is the tile-packed INT4 of TorchAO. This note is about the copy compressed without more training. The one trained further for it (the eval_vllm_C_int4_qat file has its record) had the same size and speed and got 2,097 right.',
    },
    'first-measurement': {
      label: 'How the first measurement differs from the second',
      detail: 'It says that on November 11 the same 256 questions were sent at every step and that the compressed copy then seemed to handle more. The figures of that first measurement are not in the public repository. The tables right above this line are the second one, with new questions.',
    },
    compressed: {
      label: 'The compressed copy with all 3,009 questions at once',
      detail: 'The time taken, 266.21 seconds, and the 2,090 right answers.',
    },
    'server-compressed': {
      label: 'The compressed copy on the server',
      detail: 'The record with the shared beginning read once. The fastest was 64 at a time, with 11.1 questions a second. The record with everything read every time is in the file with cacheoff in its name.',
    },
    'test-program': {
      label: 'Our test program',
      detail: 'The lines that open a new connection for every question. The clock starts before the connection is opened, so the time this takes is part of the waiting time. We did not measure how large that part is.',
    },
    'api-method': {
      label: 'How the APIs were asked',
      detail: 'The settings, the day the prices were read, how many questions were refused or used up the limit, and what this comparison cannot show. The APIs did not get the standing text that comes with our model.',
    },
    'before-training': {
      label: 'The model before its extra training',
      detail: 'The same model on the same 3,009 questions, without the extra training. It got 1,904 right in 17.39 seconds.',
    },
    'training-document': {
      label: 'The 6 ways of training and the bar',
      detail: 'A table of what was changed. It says that the bar was fixed in the code before the runs. The public history of the repository begins only after them, on November 16, so it cannot confirm that order.',
    },
    training: {
      label: 'The results of all ways of training',
      detail: 'For each way, how many questions became wrong (only_a_correct) and how many became right (only_b_correct). There are several comparisons for each; this note uses vs_reference_lora_path under final_step. They are compared with a model that was trained with a program called Unsloth, in the same way as the model in the other sections. It got 2,173 of the 3,009 questions right.',
    },
  },
}
