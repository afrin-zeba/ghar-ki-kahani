import type { Story } from "./types.ts";

// Fictional stories read by a computer voice. Times match public/sample/*.m4a.
export const sampleStories: Story[] = [
  {
    "id": "pehli-salary",
    "questionId": "salary",
    "speakerId": "suresh",
    "title": "Pehli salary aur Maa ki saree",
    "summary": "Papa's first pay packet, and the green saree he bought before anything else.",
    "status": "ready",
    "language": "Hindi",
    "audio": "/sample/pehli-salary.m4a",
    "durationSeconds": 18,
    "segments": [
      {
        "start": 0.0,
        "end": 6.09,
        "text": "मेरी पहली सैलरी साढ़े आठ सौ रुपये थी। लिफ़ाफ़े में मिली थी, और मैंने बस में तीन बार गिनी।",
        "textEn": "My first salary was eight hundred and fifty rupees. It came in an envelope, and I counted it three times on the bus."
      },
      {
        "start": 6.49,
        "end": 12.73,
        "text": "घर जाने से पहले मैं हज़रतगंज गया और माँ के लिए हरे रंग की साड़ी ली। एक सौ चालीस रुपये की थी।",
        "textEn": "Before going home I went to Hazratganj and bought a green saree for my mother. It cost a hundred and forty rupees."
      },
      {
        "start": 13.13,
        "end": 17.92,
        "text": "माँ ने डाँटा कि पैसे क्यों उड़ाए। फिर वही साड़ी उन्होंने हर त्योहार पर पहनी।",
        "textEn": "She scolded me for wasting money. Then she wore that same saree at every festival."
      }
    ],
    "events": [
      {
        "title": "First salary",
        "year": 1987,
        "dateText": "1987",
        "place": "Lucknow",
        "segment": 0
      },
      {
        "title": "Bought Dadi the green saree",
        "year": 1987,
        "dateText": "the same evening",
        "place": "Hazratganj, Lucknow",
        "segment": 1
      }
    ],
    "isNew": true
  },
  {
    "id": "scooter",
    "questionId": "scooter",
    "speakerId": "suresh",
    "title": "Three people, one scooter, all the way to Agra",
    "summary": "A borrowed scooter, a flat tyre and a very late look at the Taj Mahal.",
    "status": "ready",
    "language": "Hindi",
    "audio": "/sample/scooter.m4a",
    "durationSeconds": 17,
    "segments": [
      {
        "start": 0.0,
        "end": 5.5,
        "text": "हम तीन दोस्त थे और स्कूटर एक था। किसी ने कहा आगरा चलते हैं, तो हम चल दिए।",
        "textEn": "There were three of us and one scooter. Someone said let's go to Agra, so we went."
      },
      {
        "start": 5.9,
        "end": 12.12,
        "text": "रास्ते में टायर पंचर हो गया। एक ढाबे वाले ने रात को खाना भी खिलाया और टायर भी ठीक करवाया।",
        "textEn": "On the way the tyre went flat. A dhaba owner fed us that night and got the tyre mended too."
      },
      {
        "start": 12.52,
        "end": 16.99,
        "text": "ताजमहल हमने सुबह पाँच बजे देखा। उतना सुंदर फिर कभी नहीं लगा।",
        "textEn": "We saw the Taj Mahal at five in the morning. It never looked that beautiful again."
      }
    ],
    "events": [
      {
        "title": "Scooter trip to Agra",
        "year": 1985,
        "dateText": "1985, in college",
        "place": "Agra",
        "segment": 0
      }
    ]
  },
  {
    "id": "radio",
    "questionId": "radio",
    "speakerId": "kamla",
    "title": "One radio for the whole mohalla",
    "summary": "When Dadi's father bought the only radio on the lane, everyone came to listen.",
    "status": "ready",
    "language": "Hindi",
    "audio": "/sample/radio.m4a",
    "durationSeconds": 18,
    "segments": [
      {
        "start": 0.0,
        "end": 6.72,
        "text": "हमारे मोहल्ले में एक ही रेडियो था, और वो हमारे घर में था। शाम को पूरा मोहल्ला आँगन में बैठ जाता था।",
        "textEn": "There was only one radio in our mohalla, and it was in our house. In the evening the whole lane sat in our courtyard."
      },
      {
        "start": 7.12,
        "end": 12.06,
        "text": "बुधवार को गानों का कार्यक्रम आता था। उस दिन कोई खाना जल्दी नहीं बनाता था।",
        "textEn": "On Wednesdays there was a programme of songs. Nobody cooked on time that day."
      },
      {
        "start": 12.46,
        "end": 17.9,
        "text": "मेरे पिताजी रेडियो पर कपड़ा ढक कर रखते थे, जैसे वो घर का सबसे छोटा बच्चा हो।",
        "textEn": "My father kept the radio covered with a cloth, as if it were the youngest child in the house."
      }
    ],
    "events": [
      {
        "title": "The mohalla's only radio",
        "year": 1953,
        "dateText": "when I was about ten",
        "place": "Bareilly",
        "segment": 0
      }
    ],
    "isNew": true
  },
  {
    "id": "shaadi",
    "questionId": "wedding",
    "speakerId": "kamla",
    "title": "The day I first saw your Dada",
    "summary": "Dadi saw Dada for the first time at their own wedding. He had forgotten his glasses.",
    "status": "ready",
    "language": "Hindi",
    "audio": "/sample/shaadi.m4a",
    "durationSeconds": 18,
    "segments": [
      {
        "start": 0.0,
        "end": 5.62,
        "text": "मैंने तुम्हारे दादा को पहली बार शादी के दिन ही देखा था। उससे पहले सिर्फ़ एक फ़ोटो थी।",
        "textEn": "I saw your Dada for the first time on our wedding day. Before that there was only one photo."
      },
      {
        "start": 6.02,
        "end": 11.79,
        "text": "वो अपना चश्मा भूल आए थे। उन्होंने बाद में बताया कि उन्हें मैं बिल्कुल धुंधली दिख रही थी।",
        "textEn": "He had forgotten his glasses. He told me later that I was completely blurry to him."
      },
      {
        "start": 12.19,
        "end": 17.63,
        "text": "मैंने कहा, अच्छा हुआ। अगर साफ़ दिखती तो शायद आप भाग जाते। वो बहुत हँसे।",
        "textEn": "I said, good. If you had seen me clearly you might have run away. He laughed so much."
      }
    ],
    "events": [
      {
        "title": "Dada and Dadi's wedding",
        "year": 1963,
        "dateText": "winter of 1963",
        "place": "Bareilly",
        "segment": 0
      }
    ],
    "isNew": true
  },
  {
    "id": "aam",
    "questionId": "mango",
    "speakerId": "kamla",
    "title": "Stealing mangoes in Bareilly",
    "summary": "Four cousins, one mango tree, and a guard who pretended to be asleep.",
    "status": "ready",
    "language": "Hindi",
    "audio": "/sample/aam.m4a",
    "durationSeconds": 10,
    "segments": [
      {
        "start": 0.0,
        "end": 4.03,
        "text": "गर्मी की छुट्टियों में हम चार बहनें पड़ोस के बाग़ से आम चुराती थीं।",
        "textEn": "In the summer holidays, we four cousins used to steal mangoes from the orchard next door."
      },
      {
        "start": 4.43,
        "end": 10.04,
        "text": "चौकीदार हमेशा सोता रहता था। बरसों बाद पता चला कि वो सोने का नाटक करता था।",
        "textEn": "The guard was always asleep. Years later we found out he was only pretending."
      }
    ],
    "events": [
      {
        "title": "Mango summers",
        "dateText": "childhood summers",
        "place": "Bareilly",
        "segment": 0
      }
    ]
  },
  {
    "id": "hostel",
    "questionId": "hostel",
    "speakerId": "meena",
    "title": "Hostel food and secret noodles",
    "summary": "An electric iron, a steel tiffin and the best noodles in Jaipur.",
    "status": "ready",
    "language": "Hindi",
    "audio": "/sample/hostel.m4a",
    "durationSeconds": 12,
    "segments": [
      {
        "start": 0.0,
        "end": 3.82,
        "text": "हॉस्टल का खाना ऐसा था कि सब्ज़ी का नाम पूछना पड़ता था।",
        "textEn": "The hostel food was such that you had to ask what the vegetable was."
      },
      {
        "start": 4.22,
        "end": 11.73,
        "text": "हम कपड़े की प्रेस को उल्टा करके उस पर नूडल्स बनाते थे। वार्डन को सिर्फ़ ख़ुशबू आती थी, हम कभी पकड़े नहीं गए।",
        "textEn": "We turned the clothes iron upside down and cooked noodles on it. The warden could only smell it. We were never caught."
      }
    ],
    "events": [
      {
        "title": "Hostel years",
        "year": 1988,
        "dateText": "1988",
        "place": "Jaipur",
        "segment": 0
      }
    ]
  },
  {
    "id": "seekh",
    "questionId": "lesson",
    "speakerId": "anita",
    "title": "The money came back, the friendship did not",
    "summary": "Bua lent a friend some money and reminded her every single day.",
    "status": "ready",
    "language": "Hindi",
    "audio": "/sample/seekh.m4a",
    "durationSeconds": 13,
    "segments": [
      {
        "start": 0.0,
        "end": 4.42,
        "text": "पिताजी कहते थे, किसी की मदद करो तो उसका हिसाब मत रखो।",
        "textEn": "My father used to say, when you help someone, don't keep an account of it."
      },
      {
        "start": 4.82,
        "end": 12.63,
        "text": "एक बार मैंने सहेली को पैसे उधार दिए, और उसे रोज़ याद दिलाया। पैसे तो वापस आ गए, दोस्ती नहीं आई।",
        "textEn": "Once I lent a friend some money, and reminded her every day. The money came back. The friendship did not."
      }
    ],
    "events": [
      {
        "title": "The loan",
        "dateText": "in college",
        "place": "Lucknow",
        "segment": 1
      }
    ]
  },
  {
    "id": "baarat",
    "questionId": "wedding",
    "speakerId": "arjun",
    "title": "Lost on the way to my own baraat",
    "summary": "The horse knew the way. The band did not.",
    "status": "ready",
    "language": "English",
    "audio": "/sample/baarat.m4a",
    "durationSeconds": 13,
    "segments": [
      {
        "start": 0.0,
        "end": 5.74,
        "text": "The band took a wrong turn, and I was on the horse, so I had no choice but to follow them.",
        "textEn": "The band took a wrong turn, and I was on the horse, so I had no choice but to follow them."
      },
      {
        "start": 6.14,
        "end": 12.18,
        "text": "We danced for ten minutes outside somebody else's wedding. They gave us sweets and directions.",
        "textEn": "We danced for ten minutes outside somebody else's wedding. They gave us sweets and directions."
      }
    ],
    "events": [
      {
        "title": "Neha and Arjun's wedding",
        "year": 2022,
        "dateText": "November 2022",
        "place": "Lucknow",
        "segment": 0
      }
    ]
  },
  {
    "id": "dukaan",
    "questionId": "salary",
    "speakerId": "gopal",
    "title": "New recording from Nana",
    "summary": "",
    "status": "processing",
    "language": "",
    "audio": "",
    "durationSeconds": 0,
    "segments": [],
    "events": []
  },
  {
    "id": "school",
    "questionId": "hostel",
    "speakerId": "sarla",
    "title": "Recording from Nani",
    "summary": "",
    "status": "failed",
    "language": "",
    "audio": "",
    "durationSeconds": 0,
    "segments": [],
    "events": []
  }
];
