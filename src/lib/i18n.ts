import { BRAND_NAME, BRAND_TAGLINE_KZ, BRAND_TAGLINE_RU } from "@/config/brand";

export type Locale = "kk" | "ru";

type BrandTranslation = {
  name: string;
  tagline: string;
};

type GamesTranslation = {
  nav: string;
  hubTitle: string;
  hubSubtitle: string;
  createCardTitle: string;
  createCardBody: string;
  createCardCta: string;
  readyCardTitle: string;
  readyCardBody: string;
  readyCardCta: string;
  readyTitle: string;
  readySubtitle: string;
  vowelsTitle: string;
  vowelsDesc: string;
  play: string;
  createTitle: string;
  createSubtitle: string;
  gameType: string;
  gameName: string;
  gameNamePlaceholder: string;
  grade: string;
  category: string;
  wordCount: string;
  prepareWords: string;
  preparingWords: string;
  preview: string;
  previewHint: string;
  addWord: string;
  addWordPlaceholder: string;
  edit: string;
  remove: string;
  replace: string;
  save: string;
  saved: string;
  copyLink: string;
  linkCopied: string;
  copyFailed: string;
  delete: string;
  deleteConfirm: string;
  deleteConfirmBody: string;
  cancel: string;
  confirmDelete: string;
  myGames: string;
  myGamesEmpty: string;
  myGamesEmptyHint: string;
  loading: string;
  loadError: string;
  saveError: string;
  deleteError: string;
  generateError: string;
  notFound: string;
  notFoundHint: string;
  backToGames: string;
  gameTitle: string;
  progress: string;
  legendVowel: string;
  legendConsonant: string;
  instruction: string;
  check: string;
  fillAll: string;
  correct: string;
  hasErrors: string;
  fix: string;
  nextWord: string;
  finish: string;
  result: string;
  stars: string;
  wordLabel: string;
  aiUnavailable: string;
  correctWords: string;
  totalWords: string;
  percent: string;
  playAgain: string;
  otherGame: string;
  fullscreen: string;
  exitFullscreen: string;
  vowel: string;
  consonant: string;
  reset: string;
  letterAria: string;
  letterAriaColored: string;
  defaultTitle: string;
  invalidWord: string;
  invalidWordHint: string;
  emojiPicker: string;
  wordsReady: string;
  loginToSave: string;
  loginToSaveHint: string;
  loginToCreate: string;
  publicLink: string;
  createdOn: string;
  wordsCount: string;
  classLabel: string;
  wordEdited: string;
  wordRemoved: string;
  wordReplaced: string;
  wordAdded: string;
  maxWords: string;
  categories: {
    mixed: string;
    animals: string;
    fruits: string;
    school: string;
    nature: string;
    food: string;
    transport: string;
    home: string;
  };
  grades: {
    grade1: string;
    grade2: string;
    grade3: string;
    grade4: string;
  };
};

type TranslationSet = {
  brand: BrandTranslation;
  language: {
    kazakh: string;
    russian: string;
    label: string;
  };
  appNav: {
    dashboard: string;
    assistant: string;
    images: string;
    planner: string;
    openLesson: string;
    presentation: string;
    tasks: string;
    quiz: string;
    questions: string;
    games: string;
    projects: string;
    workspace: string;
    support: string;
    settings: string;
    admin: string;
  };
  sidebar: {
    menu: string;
    tagline: string;
    description: string;
    openAssistant: string;
    closeMenu: string;
    collapse: string;
    expand: string;
    groupPlanning: string;
    groupMaterials: string;
    groupGames: string;
    groupWorkspace: string;
    groupSystem: string;
    profile: string;
  };
  nav: {
    home: string;
    tools: string;
    games: string;
    projects: string;
    more: string;
    moreTitle: string;
    close: string;
    chat: string;
  };
  common: {
    retry: string;
    cancel: string;
    save: string;
    saving: string;
    saved: string;
    delete: string;
    deleting: string;
    edit: string;
    copy: string;
    copied: string;
    copyFailed: string;
    download: string;
    print: string;
    loading: string;
    generating: string;
    error: string;
    errorBody: string;
    empty: string;
    search: string;
    back: string;
    open: string;
    close: string;
    confirm: string;
    createdOn: string;
    wordsCount: string;
    stageStructure: string;
    stageText: string;
    stageTable: string;
    stageSlides: string;
    notFoundTitle: string;
    notFoundBody: string;
    goDashboard: string;
    goHome: string;
  };
  generator: {
    lessonData: string;
    lessonDataHint: string;
    requiredHint: string;
    resultHere: string;
    resultHereHint: string;
    editable: string;
    keepSaved: string;
    materialReady: string;
    generateFailed: string;
    invalidStructure: string;
    emptyResult: string;
    saveFirst: string;
    projectSaved: string;
    projectUpdated: string;
    projectSaveFailed: string;
    projectNotFound: string;
    copied: string;
    docxReady: string;
    docxFailed: string;
    pdfReady: string;
    pdfFailed: string;
    pptxReady: string;
    pptxFailed: string;
    pdfViewMissing: string;
    serverNote: string;
    signIn: string;
    fieldSubject: string;
    fieldSubjectPh: string;
    fieldGrade: string;
    fieldGradePh: string;
    fieldTopic: string;
    fieldTopicPh: string;
    fieldGoal: string;
    fieldGoalPh: string;
    fieldSlideCount: string;
    fieldTaskCount: string;
    fieldQuizCount: string;
    fieldStyle: string;
    fieldDifficulty: string;
    styleModern: string;
    styleScience: string;
    styleKids: string;
    styleClassic: string;
    diffEasy: string;
    diffMedium: string;
    diffHard: string;
    slideLabel: string;
    questionLabel: string;
    taskLabel: string;
    sectionContent: string;
    presentationTitle: string;
    presentationDesc: string;
    tasksTitle: string;
    tasksDesc: string;
    quizTitle: string;
    quizDesc: string;
    plannerTitle: string;
    plannerDesc: string;
    openLessonTitle: string;
    openLessonDesc: string;
    stageMinutes: string;
    editStages: string;
    editStagesHint: string;
    stageName: string;
    minutes: string;
    teacherAction: string;
    studentAction: string;
    assessment: string;
    resources: string;
    planReady: string;
    planHere: string;
    planHereHint: string;
    timeMismatch: string;
    createPlanFirst: string;
    educationLevel: string;
    schoolStudent: string;
    collegeStudent: string;
    universityStudent: string;
    grade: string;
    course: string;
    choose: string;
    section: string;
    learningObjective: string;
    lessonObjective: string;
    teacherName: string;
    date: string;
    duration: string;
    studentCount: string;
    openLessonFormat: string;
    technologies: string;
    teachingMethods: string;
    assessmentMethods: string;
    studentLevel: string;
    specialNeeds: string;
    comment: string;
    classLabel: string;
    courseLabel: string;
  };
  dashboard: {
    greeting: string;
    subtitle: string;
    topicPlaceholder: string;
    start: string;
    groupPlanning: string;
    groupMaterials: string;
    groupGames: string;
    groupChat: string;
    continueTitle: string;
    continueEmpty: string;
    continueEmptyHint: string;
    viewAll: string;
    toolPlanner: string;
    toolPlannerBody: string;
    toolOpenLesson: string;
    toolOpenLessonBody: string;
    toolPresentation: string;
    toolTasks: string;
    toolQuiz: string;
    toolImages: string;
    toolQuestions: string;
    toolGames: string;
    toolGamesBody: string;
    toolChat: string;
    toolChatBody: string;
    recentCount: string;
  };
  header: {
    workspace: string;
    search: string;
    assistant: string;
    lightMode: string;
    darkMode: string;
    notifications: string;
    markAllRead: string;
    emptyNotifications: string;
    teacher: string;
    admin: string;
    accountSettings: string;
    signOut: string;
  };
  auth: {
    modes: Record<"login" | "register" | "forgot" | "reset", { title: string; subtitle: string; button: string }>;
    teacherWorkspace: string;
    platformBadge: string;
    heroTitle: string;
    heroBody: string;
    fullName: string;
    namePlaceholder: string;
    email: string;
    password: string;
    newPassword: string;
    passwordHint: string;
    forgotPassword: string;
    processing: string;
    noAccount: string;
    hasAccount: string;
    backToLogin: string;
    supabaseUnavailable: string;
    sessionUnavailable: string;
    callbackInvalid: string;
    passwordTooShort: string;
    signupSuccess: string;
    resetSent: string;
    passwordSaved: string;
    requestFailed: string;
    footer: string;
  };
  support: {
    badge: string;
    title: string;
    description: string;
    newRequest: string;
    myRequests: string;
    requestCount: string;
    noRequests: string;
    noRequestsHint: string;
    newSupportRequest: string;
    subject: string;
    message: string;
    subjectPlaceholder: string;
    messagePlaceholder: string;
    send: string;
    loading: string;
    open: string;
    closed: string;
    noMessage: string;
    queryOpen: string;
    queryClosed: string;
    you: string;
    team: string;
    read: string;
    delivered: string;
    closedHint: string;
    chooseConversation: string;
    chooseConversationHint: string;
    pollingHint: string;
    sentNotice: string;
    replyNotice: string;
    loadRequestsError: string;
    loadMessagesError: string;
    sendRequestError: string;
    sendMessageError: string;
  };
  landing: {
    nav: {
      features: string;
      about: string;
      how: string;
      audience: string;
      support: string;
      login: string;
      register: string;
    };
    badge: string;
    title: string;
    description: string;
    start: string;
    explore: string;
    proof: string[];
    featuresTitle: string;
    featuresLead: string;
    features: { title: string; body: string; cta: string }[];
    aboutTitle: string;
    aboutBody: string;
    howTitle: string;
    steps: { title: string; body: string }[];
    audienceTitle: string;
    audience: string[];
    previewTitle: string;
    previewAssistant: string;
    faqTitle: string;
    faq: { question: string; answer: string }[];
    supportTitle: string;
    supportBody: string;
    footer: string;
  };
  games: GamesTranslation;
  projectSupport: {
    back: string;
    eyebrow: string;
    title: string;
    intro: string;
    projectTitle: string;
    projectBody: string;
    developerTitle: string;
    developer: string[];
    talk: string;
    kaspi: string;
    kaspiUnavailable: string;
    share: string;
    feedback: string;
    copied: string;
    shared: string;
    copyFailed: string;
  };
};

export const translations: Record<Locale, TranslationSet> = {
  kk: {
    brand: { name: BRAND_NAME, tagline: BRAND_TAGLINE_KZ },
    language: { kazakh: "Қазақша", russian: "Русский", label: "Тіл" },
    appNav: {
      dashboard: "Басты бет",
      assistant: "AI көмекші",
      images: "Сурет жасау",
      planner: "ҚМЖ жасау",
      openLesson: "Ашық сабақ жасау",
      presentation: "Презентация жасау",
      tasks: "Тапсырма құрастыру",
      quiz: "Тест жасау",
      questions: "Сұрақтар мен жауаптар",
      games: "Ойындар",
      projects: "Менің жобаларым",
      workspace: "Жұмыс кеңістігі",
      support: "Қолдау орталығы",
      settings: "Баптаулар",
      admin: "Әкімші панелі",
    },
    sidebar: {
      menu: "МӘЗІР",
      tagline: "Ақылды құралдар",
      description: "Сабақ материалдарын бір жұмыс кеңістігінде дайындаңыз.",
      openAssistant: "AI көмекшіні ашу",
      closeMenu: "Мәзірді жабу",
      collapse: "Мәзірді жию",
      expand: "Мәзірді жаю",
      groupPlanning: "Жоспарлау",
      groupMaterials: "Материалдар",
      groupGames: "Ойындар",
      groupWorkspace: "Жұмыс кеңістігі",
      groupSystem: "Жүйе",
      profile: "Профиль",
    },
    nav: {
      home: "Басты",
      tools: "Құралдар",
      games: "Ойындар",
      projects: "Жобалар",
      more: "Тағы",
      moreTitle: "Барлық бөлімдер",
      close: "Жабу",
      chat: "Чат",
    },
    common: {
      retry: "Қайталау",
      cancel: "Болдырмау",
      save: "Сақтау",
      saving: "Сақталуда...",
      saved: "Сақталды",
      delete: "Жою",
      deleting: "Жойылуда...",
      edit: "Өңдеу",
      copy: "Көшіру",
      copied: "Көшірілді",
      copyFailed: "Көшіру мүмкін болмады",
      download: "Жүктеу",
      print: "Басып шығару",
      loading: "Жүктелуде...",
      generating: "Дайындалуда...",
      error: "Қате пайда болды",
      errorBody: "Әрекетті орындау мүмкін болмады. Қайта көріңіз.",
      empty: "Әзірге дерек жоқ",
      search: "Іздеу",
      back: "Артқа",
      open: "Ашу",
      close: "Жабу",
      confirm: "Растау",
      createdOn: "Құрылған күні",
      wordsCount: "сөз",
      stageStructure: "Құрылым жасалуда…",
      stageText: "Мәтін жазылуда…",
      stageTable: "Кесте жиналуда…",
      stageSlides: "Слайдтар дайындалуда…",
      notFoundTitle: "Бет табылмады",
      notFoundBody: "Сілтеме ескірген немесе бет жылжытылған. Басты беттен жалғастырыңыз.",
      goDashboard: "Жұмыс кеңістігіне",
      goHome: "Басты бетке",
    },
    generator: {
      lessonData: "Сабақ мәліметтері",
      lessonDataHint: "Міндетті өрістерді толтырып, нәтиже жасаңыз.",
      requiredHint: "Міндетті өріс",
      resultHere: "Нәтиже осы жерде ашылады",
      resultHereHint: "Форманы толтырып, батырманы басыңыз. Дайын материалды өңдеп, сақтай аласыз.",
      editable: "Өңдеуге болады",
      keepSaved: "Өзгерістерді жоғалтпау үшін сақтаңыз.",
      materialReady: "Материал дайын. Қажет болса, өңдеп сақтаңыз.",
      generateFailed: "Материал жасау мүмкін болмады.",
      invalidStructure: "Жауап жарамсыз құрылымда қайтарылды.",
      emptyResult: "Нәтиже құрастырылмады.",
      saveFirst: "Алдымен материалды жасаңыз.",
      projectSaved: "Жоба «Менің жобаларым» бөліміне сақталды.",
      projectUpdated: "Өзгерістер жобаға сақталды.",
      projectSaveFailed: "Жобаны сақтау мүмкін болмады.",
      projectNotFound: "Бұл жоба табылмады немесе жойылған.",
      copied: "Материал алмасу буферіне көшірілді.",
      docxReady: "DOCX құжаты жүктелді.",
      docxFailed: "DOCX құжатын жасау мүмкін болмады.",
      pdfReady: "PDF құжаты жүктелді.",
      pdfFailed: "PDF жасау мүмкін болмады. Басып шығару терезесі арқылы сақтап көріңіз.",
      pptxReady: "PPTX презентациясы жүктелді.",
      pptxFailed: "PPTX презентациясын жасау мүмкін болмады.",
      pdfViewMissing: "PDF жасауға арналған құжат көрінісі табылмады.",
      serverNote: "Материал серверде жасалады. API кілті браузерге берілмейді.",
      signIn: "Аккаунтқа кіру",
      fieldSubject: "Пән",
      fieldSubjectPh: "Мысалы: Қазақстан тарихы",
      fieldGrade: "Сынып",
      fieldGradePh: "7",
      fieldTopic: "Тақырып",
      fieldTopicPh: "Мысалы: Қазақ хандығының құрылуы",
      fieldGoal: "Оқу мақсаты",
      fieldGoalPh: "Оқу мақсатын енгізіңіз немесе бос қалдырыңыз",
      fieldSlideCount: "Слайд саны",
      fieldTaskCount: "Тапсырма саны",
      fieldQuizCount: "Сұрақ саны",
      fieldStyle: "Стиль",
      fieldDifficulty: "Қиындық деңгейі",
      styleModern: "Заманауи минимализм",
      styleScience: "Ғылыми",
      styleKids: "Жарқын әрі балаларға арналған",
      styleClassic: "Классикалық",
      diffEasy: "Жеңіл",
      diffMedium: "Орташа",
      diffHard: "Күрделі",
      slideLabel: "Слайд",
      questionLabel: "Сұрақ",
      taskLabel: "Тапсырма",
      sectionContent: "мазмұны",
      presentationTitle: "Презентация жасау",
      presentationDesc: "Әр слайдқа тақырып, қысқа мазмұн және визуал идея дайындаңыз.",
      tasksTitle: "Тапсырма құрастыру",
      tasksDesc: "Әртүрлі форматтағы тапсырмаларды дұрыс жауап және түсіндірмесімен жасаңыз.",
      quizTitle: "Тест жасау",
      quizDesc: "Жауап кілті мен түсіндірмесі бар бағалау тестін әзірлеңіз.",
      plannerTitle: "ҚМЖ жасау",
      plannerDesc: "Сабақ мақсаты мен оқу мақсатына сай қысқа мерзімді жоспар құрастырыңыз.",
      openLessonTitle: "Ашық сабақ жасау",
      openLessonDesc: "Интерактивті ашық сабақ сценарийін кезеңдер мен таймингпен жасаңыз.",
      stageMinutes: "Кезеңдер",
      editStages: "Сабақ кезеңдерін өңдеу",
      editStagesHint: "Өңдеген соң жүктеу немесе сақтауды басыңыз. Уақыт қосындысы жалпы ұзақтыққа тең болуы керек.",
      stageName: "Кезең атауы",
      minutes: "Минут",
      teacherAction: "Педагогтің әрекеті",
      studentAction: "Оқушының әрекеті",
      assessment: "Бағалау",
      resources: "Ресурстар",
      planReady: "Жоспар дайын. Өңдеп, жобаңызға сақтаңыз.",
      planHere: "Жоспарыңыз осы жерде ашылады",
      planHereHint: "Пән, оқу мақсаты және тақырыпты енгізіңіз. Нақты сұрақтар үшін оқу материалын тіркеңіз.",
      timeMismatch: "Кезеңдер уақыты жалпы ұзақтыққа тең болуы керек.",
      createPlanFirst: "Алдымен жоспар құрыңыз.",
      educationLevel: "Білім деңгейі",
      schoolStudent: "Мектеп оқушысы",
      collegeStudent: "Колледж студенті",
      universityStudent: "Университет студенті",
      grade: "Сынып",
      course: "Курс",
      choose: "Таңдаңыз",
      section: "Бөлім",
      learningObjective: "Оқу мақсаты",
      lessonObjective: "Сабақ мақсаты",
      teacherName: "Педагогтің аты-жөні",
      date: "Күні",
      duration: "Сабақ ұзақтығы (мин)",
      studentCount: "Оқушы саны",
      openLessonFormat: "Ашық сабақ форматы",
      technologies: "Оқыту технологиялары",
      teachingMethods: "Оқыту әдістері",
      assessmentMethods: "Бағалау әдістері",
      studentLevel: "Оқушы деңгейіне бейімдеу",
      specialNeeds: "ЕБҚ бейімдеуі",
      comment: "Қосымша ақпарат",
      classLabel: "сынып",
      courseLabel: "курс",
    },
    dashboard: {
      greeting: "Бүгін не дайындаймыз?",
      subtitle: "Тақырыпты жазыңыз — қалғанын платформа дайындайды.",
      topicPlaceholder: "Тақырыпты жазыңыз",
      start: "Жасау",
      groupPlanning: "Жоспарлау",
      groupMaterials: "Материалдар",
      groupGames: "Ойындар",
      groupChat: "Чат",
      continueTitle: "Жалғастыру",
      continueEmpty: "Жалғастыратын жоба жоқ",
      continueEmptyHint: "Алғашқы материалыңызды жасаңыз — ол осында көрінеді.",
      viewAll: "Барлығын көру",
      toolPlanner: "ҚМЖ",
      toolPlannerBody: "Қысқа мерзімді жоспар: кезеңдер, мақсат, бағалау және ресурстар.",
      toolOpenLesson: "Ашық сабақ",
      toolOpenLessonBody: "Интерактивті ашық сабақ сценарийі.",
      toolPresentation: "Презентация",
      toolTasks: "Тапсырма",
      toolQuiz: "Тест",
      toolImages: "Сурет",
      toolQuestions: "Сұрақтар",
      toolGames: "Ойындар",
      toolGamesBody: "Сыныпқа арналған интерактивті ойындар.",
      toolChat: "AI көмекші",
      toolChatBody: "Сабақ туралы сұрақ қойыңыз.",
      recentCount: "жоба",
    },
    header: {
      workspace: "Жұмыс кеңістігі",
      search: "Құжаттардан іздеу...",
      assistant: "AI көмекші",
      lightMode: "Жарық режимін қосу",
      darkMode: "Қараңғы режимді қосу",
      notifications: "Хабарландырулар",
      markAllRead: "Барлығын оқылды",
      emptyNotifications: "Әзірге хабарландыру жоқ.",
      teacher: "Мұғалім",
      admin: "Әкімші",
      accountSettings: "Аккаунт баптаулары",
      signOut: "Аккаунттан шығу",
    },
    auth: {
      modes: {
        login: { title: "Қош келдіңіз!", subtitle: "UstazLab жұмыс кеңістігіне кіріңіз.", button: "Аккаунтқа кіру" },
        register: { title: "Мұғалім ретінде тіркелу", subtitle: "AI көмегімен ҚМЖ, сабақ жоспарлары және ашық сабақ материалдарын жасаңыз.", button: "Тіркелу" },
        forgot: { title: "Құпиясөзді қалпына келтіру", subtitle: "Электрондық поштаңызға қауіпсіз сілтеме жібереміз.", button: "Сілтеме жіберу" },
        reset: { title: "Жаңа құпиясөз", subtitle: "Аккаунтыңыз үшін жаңа құпиясөз орнатыңыз.", button: "Құпиясөзді сақтау" },
      },
      teacherWorkspace: "Мұғалімдерге арналған жұмыс кеңістігі",
      platformBadge: "Мұғалімге арналған AI платформа",
      heroTitle: "Сабағыңызды сенімді жоспарлаңыз.",
      heroBody: "ҚМЖ, ашық сабақ, тапсырма және оқу материалдары — бір қауіпсіз жұмыс кеңістігінде.",
      fullName: "Аты-жөні",
      namePlaceholder: "Атыңызды енгізіңіз",
      email: "Электрондық пошта",
      password: "Құпиясөз",
      newPassword: "Жаңа құпиясөз",
      passwordHint: "Кемінде 8 таңба",
      forgotPassword: "Құпиясөзді ұмыттыңыз ба?",
      processing: "Өңделіп жатыр...",
      noAccount: "Аккаунтыңыз жоқ па?",
      hasAccount: "Аккаунтыңыз бар ма?",
      backToLogin: "Кіру бетіне оралу",
      supabaseUnavailable: "Жүйеге кіру үшін Supabase URL және publishable key серверде бапталуы керек.",
      sessionUnavailable: "Сессияны тексеру мүмкін болмады. Қайта кіріп көріңіз.",
      callbackInvalid: "Email сілтемесінің мерзімі аяқталған немесе ол жарамсыз. Қайта сұратып көріңіз.",
      passwordTooShort: "Құпиясөз кемінде 8 таңбадан тұруы керек.",
      signupSuccess: "Тіркелу сәтті. Аккаунтты белсендіру үшін email-ге жіберілген сілтемені басыңыз.",
      resetSent: "Егер бұл email тіркелген болса, құпиясөзді қалпына келтіру сілтемесі жіберілді.",
      passwordSaved: "Құпиясөз жаңартылды. Жұмыс кеңістігіне өтіп жатырсыз.",
      requestFailed: "Сұрауды орындау мүмкін болмады.",
      footer: "© 2026 UstazLab · Қазақстан мұғалімдеріне арналған",
    },
    support: {
      badge: "Қолдау орталығы",
      title: "Біз сізге көмектесеміз",
      description: "Сұрақ жіберіңіз — жауаптар осы бетте сақталады.",
      newRequest: "Жаңа сұрау",
      myRequests: "Менің сұрауларым",
      requestCount: "сұрау",
      noRequests: "Сұрау әлі жоқ",
      noRequestsHint: "Қажет болса, жаңа сұрау бастаңыз.",
      newSupportRequest: "Жаңа қолдау сұрауы",
      subject: "Тақырып",
      message: "Хабарлама",
      subjectPlaceholder: "Мысалы: құжатты сақтау туралы сұрақ",
      messagePlaceholder: "Мәселеңізді сипаттаңыз...",
      send: "Жіберу",
      loading: "Қолдау деректері жүктеліп жатыр...",
      open: "Ашық",
      closed: "Жабық",
      noMessage: "Әзірге хабарлама жоқ",
      queryOpen: "Сұрау ашық",
      queryClosed: "Сұрау жабық",
      you: "Сіз",
      team: "Қолдау тобы",
      read: "Оқылды",
      delivered: "Жеткізілді",
      closedHint: "Сұрау жабылды. Қажет болса, жаңа сұрау ашыңыз.",
      chooseConversation: "Сұрауды таңдаңыз",
      chooseConversationHint: "Сол жақтан диалогты ашыңыз немесе жаңа қолдау сұрауын бастаңыз.",
      pollingHint: "Хабарламалар дерекқорда сақталады және жаңа жауаптарды автоматты түрде тексеріп отырады.",
      sentNotice: "Хабарлама қолдау орталығына жіберілді.",
      replyNotice: "Хабарлама жіберілді.",
      loadRequestsError: "Қолдау сұрауларын жүктеу мүмкін болмады.",
      loadMessagesError: "Хабарламаларды жүктеу мүмкін болмады.",
      sendRequestError: "Қолдау сұрауын жіберу мүмкін болмады.",
      sendMessageError: "Хабарламаны жіберу мүмкін болмады.",
    },
    landing: {
      nav: {
        features: "Мүмкіндіктер",
        about: "Жоба туралы",
        how: "Қалай жұмыс істейді",
        audience: "Кімдерге арналған",
        support: "Қолдау",
        login: "Кіру",
        register: "Тіркелу",
      },
      badge: "Мұғалімдерге арналған оқу платформасы",
      title: "Сабаққа дайындықты жеңіл әрі жүйелі етіңіз",
      description: "ҚМЖ, ашық сабақ және оқу материалдарын бір жұмыс кеңістігінде жоспарлап, сақтаңыз. AI құралдарына сұрау жіберу үшін аккаунт қажет.",
      start: "Жұмысты бастау",
      explore: "Платформа мүмкіндіктері",
      proof: ["Жеке жұмыс кеңістігі", "Құжаттарды сақтау және экспорттау", "Қазақша және орысша сұраулар"],
      featuresTitle: "Оқу жұмысына арналған құралдар",
      featuresLead: "Негізгі жұмыс ағындары бір жерде — материал дайындаудан бастап, сақтап қайта ашуға дейін.",
      features: [
        { title: "ҚМЖ құрастыру", body: "Пән, сынып, тақырып және оқу мақсатына сай сабақ жоспарын жасап, нәтижені өңдеп сақтаңыз.", cta: "ҚМЖ жасау" },
        { title: "Ашық сабақ", body: "Ашық сабақтың кезеңдерін жоспарлап, мұғалім мен оқушы әрекеттерін бір құжатқа жинаңыз.", cta: "Сабақ жоспарлау" },
        { title: "AI және материалдар", body: "AI көмекші, тапсырмалар және оқу құжаттары бір жұмыс кеңістігінде. AI қолжетімділігі сервер конфигурациясына тәуелді.", cta: "Құралдарды көру" },
      ],
      aboutTitle: "Қазақстан мұғалімдеріне арналған",
      aboutBody: "ҚМЖ құрастырыңыз, ашық сабаққа дайындалыңыз және материалдарыңызды жеке жұмыс кеңістігінде сақтаңыз. AI ұсынған мазмұнды сабаққа қолданар алдында міндетті түрде тексеріңіз.",
      howTitle: "Қалай жұмыс істейді?",
      steps: [
        { title: "1. Аккаунтқа кіріңіз", body: "Жеке құжаттар мен AI құралдарын пайдалану үшін тіркеліңіз." },
        { title: "2. Құралды таңдаңыз", body: "Сабақ жоспарын, ашық сабақты немесе басқа оқу материалын әзірлеуді бастаңыз." },
        { title: "3. Тексеріп, сақтаңыз", body: "Нәтижені қарап шығып, өңдеңіз және жұмыс кеңістігіңізге сақтаңыз." },
      ],
      audienceTitle: "Кімдерге арналған?",
      audience: ["Мектеп мұғалімдеріне — күнделікті сабақ жоспары үшін", "Колледж оқытушыларына — пәндік материалдарды әзірлеу үшін", "ЖОО оқытушыларына — оқу құжаттарын бір жерде сақтау үшін"],
      previewTitle: "Сабақ жоспары",
      previewAssistant: "AI оқу көмекшісі",
      faqTitle: "Жиі қойылатын сұрақтар",
      faq: [
        { question: "Сайтты қолдану үшін аккаунт керек пе?", answer: "Басты бет пен жоба туралы ақпарат ашық. Жеке жұмыс кеңістігі, AI және қолдау чаты үшін аккаунтқа кіру қажет." },
        { question: "AI жауабы автоматты түрде дұрыс па?", answer: "Жоқ. Жасалған материалды мұғалім тексеріп, оқу мақсаты мен нақты деректерге сәйкестігін бағалауы керек." },
        { question: "AI қызметі неге қолжетімсіз болуы мүмкін?", answer: "AI сұраулары сервердегі Lareper API конфигурациясына тәуелді. Конфигурация болмаса немесе сервис жауап бермесе, сайт қатені көрсетеді." },
      ],
      supportTitle: "Жобаны қолдаңыз",
      supportBody: "Ұсыныс, пікір немесе жобаға қолдау көрсету жолдарын қараңыз.",
      footer: "Оқу материалдарын жоспарлауға арналған жұмыс кеңістігі.",
    },
    games: {
      nav: "Ойындар",
      hubTitle: "Ойындар",
      hubSubtitle: "Сыныбыңызға арналған интерактивті білім беру ойындары.",
      createCardTitle: "Ойын құру",
      createCardBody: "Сыныбыңызға арналған интерактивті ойын жасаңыз.",
      createCardCta: "Ойын құру",
      readyCardTitle: "Дайын ойындар",
      readyCardBody: "Дайын білім беру ойындарын таңдаңыз және ойнаңыз.",
      readyCardCta: "Ойындарды көру",
      readyTitle: "Дайын ойындар",
      readySubtitle: "Дайын білім беру ойындарын таңдаңыз және ойнаңыз.",
      vowelsTitle: "Дауысты және дауыссыз дыбыстар",
      vowelsDesc: "Сөздің әр әрпіне дұрыс түсті таңда: қызыл – дауысты, көк – дауыссыз.",
      play: "Ойнау",
      createTitle: "Ойын құру",
      createSubtitle: "Сөздерді дайындап, тексеріп, сыныбыңызбен бөлісіңіз.",
      gameType: "Ойын түрі",
      gameName: "Ойын атауы",
      gameNamePlaceholder: "Атауын енгізіңіз (міндетті емес)",
      grade: "Сынып",
      category: "Санат",
      wordCount: "Сөз саны",
      prepareWords: "Сөздерді дайындау",
      preparingWords: "Сөздер дайындалуда...",
      preview: "Сөздерді алдын ала қарау",
      previewHint: "Сақтамас бұрын барлық сөзді тексеріңіз. Қажет болса, өңдеңіз немесе ауыстырыңыз.",
      addWord: "Сөз қосу",
      addWordPlaceholder: "Жаңа сөз (қазақша)",
      edit: "Өңдеу",
      remove: "Жою",
      replace: "Ауыстыру",
      save: "Сақтау",
      saved: "Ойын сақталды.",
      copyLink: "Сілтемені көшіру",
      linkCopied: "Сілтеме көшірілді.",
      copyFailed: "Сілтемені көшіру мүмкін болмады.",
      delete: "Жою",
      deleteConfirm: "Ойынды жою керек пе?",
      deleteConfirmBody: "Бұл әрекетті қайтару мүмкін емес. Ойын сілтемесі де жұмысын тоқтатады.",
      cancel: "Болдырмау",
      confirmDelete: "Иә, жою",
      myGames: "Менің ойындарым",
      myGamesEmpty: "Сақталған ойын әзірге жоқ",
      myGamesEmptyHint: "Алғашқы ойыныңызды жасап, сақтаңыз.",
      loading: "Жүктелуде...",
      loadError: "Ойындарды жүктеу мүмкін болмады. Қайта көріңіз.",
      saveError: "Ойынды сақтау мүмкін болмады. Қайта көріңіз.",
      deleteError: "Ойынды жою мүмкін болмады. Қайта көріңіз.",
      generateError: "Сөздерді дайындау мүмкін болмады. Қайта көріңіз.",
      notFound: "Ойын табылмады",
      notFoundHint: "Сілтеме ескірген немесе ойын жабылған. Мұғалімнен жаңа сілтеме сұраңыз.",
      backToGames: "Ойындарға оралу",
      gameTitle: "Дыбыстың түсін таңда",
      progress: "Прогресс",
      legendVowel: "Қызыл – дауысты",
      legendConsonant: "Көк – дауыссыз",
      instruction: "Әріпті басып түсін ауыстыр",
      check: "Тексеру",
      fillAll: "Барлық әріпті бояңыз",
      correct: "Дұрыс! Тамаша!",
      hasErrors: "Қателер бар. Түзетіп көр",
      fix: "Түзету",
      nextWord: "Келесі сөз",
      finish: "Нәтижені көру",
      result: "Нәтиже",
      stars: "Жұлдыздар",
      wordLabel: "Сөз",
      aiUnavailable: "Сөздер дайын банкадан алынды.",
      correctWords: "Дұрыс сөздер",
      totalWords: "Барлық сөздер",
      percent: "Дұрыс жауаптар",
      playAgain: "Қайта ойнау",
      otherGame: "Басқа ойын",
      fullscreen: "Толық экран",
      exitFullscreen: "Экраннан шығу",
      vowel: "дауысты",
      consonant: "дауыссыз",
      reset: "Қалпына келтіру",
      letterAria: "әріп, түс таңдалмаған",
      letterAriaColored: "әріп, түс таңдалған",
      defaultTitle: "Дауысты және дауыссыз дыбыстар",
      invalidWord: "Бұл сөз жарамсыз",
      invalidWordHint: "Тек қазақ кириллицасымен жазыңыз: бос орын, сан, ь және ъ болмауы керек.",
      emojiPicker: "Эмодзи таңдау",
      wordsReady: "Сөздер дайын!",
      loginToSave: "Сақтау үшін аккаунтқа кіріңіз",
      loginToSaveHint: "Ойынды сақтап, сілтемемен бөлісу үшін мұғалім аккаунты қажет.",
      loginToCreate: "Ойын құру үшін мұғалім аккаунтына кіріңіз.",
      publicLink: "Ашық сілтеме",
      createdOn: "Құрылған күні",
      wordsCount: "сөз",
      classLabel: "сынып",
      wordEdited: "Сөз өзгертілді.",
      wordRemoved: "Сөз жойылды.",
      wordReplaced: "Сөз ауыстырылды.",
      wordAdded: "Сөз қосылды.",
      maxWords: "Ең көбі 20 сөз қосуға болады.",
      categories: {
        mixed: "Аралас",
        animals: "Жануарлар",
        fruits: "Жемістер мен көкөністер",
        school: "Мектеп",
        nature: "Табиғат",
        food: "Тағам",
        transport: "Көлік",
        home: "Үй мен отбасы",
      },
      grades: {
        grade1: "1-сынып",
        grade2: "2-сынып",
        grade3: "3-сынып",
        grade4: "4-сынып",
      },
    },
    projectSupport: {
      back: "Басты бет",
      eyebrow: "Жобаға қолдау",
      title: "UstazLab жобасын қолдаңыз",
      intro: "Жоба туралы ақпаратпен танысып, кері байланыс жіберіңіз немесе қолдау тәсілдерін қараңыз.",
      projectTitle: "Жоба туралы",
      projectBody: "UstazLab — Қазақстан мұғалімдеріне сабақ жоспарлары мен оқу материалдарын әзірлеуге арналған AI платформасы.",
      developerTitle: "Әзірлеуші туралы",
      developer: ["Dauren Nurbolat", "Almaty Polytechnic College студенті", "1-курс"],
      talk: "Әзірлеушімен сөйлесу",
      kaspi: "Kaspi арқылы қолдау көрсету",
      kaspiUnavailable: "Төлем деректері әлі қосылмаған",
      share: "Сайтты досыңа бөлісу",
      feedback: "Кері байланыс",
      copied: "Сайт сілтемесі көшірілді.",
      shared: "Бөлісу мәзірі ашылды.",
      copyFailed: "Сілтемені көшіру мүмкін болмады.",
    },
  },
  ru: {
    brand: { name: BRAND_NAME, tagline: BRAND_TAGLINE_RU },
    language: { kazakh: "Қазақша", russian: "Русский", label: "Язык" },
    appNav: {
      dashboard: "Главная",
      assistant: "AI-помощник",
      images: "Создать изображение",
      planner: "План урока",
      openLesson: "Открытый урок",
      presentation: "Презентация",
      tasks: "Создать задание",
      quiz: "Создать тест",
      questions: "Вопросы и ответы",
      games: "Игры",
      projects: "Мои проекты",
      workspace: "Рабочее пространство",
      support: "Поддержка",
      settings: "Настройки",
      admin: "Панель администратора",
    },
    sidebar: {
      menu: "МЕНЮ",
      tagline: "Умные инструменты",
      description: "Создавайте учебные материалы в одном рабочем пространстве.",
      openAssistant: "Открыть AI-помощника",
      closeMenu: "Закрыть меню",
      collapse: "Свернуть меню",
      expand: "Развернуть меню",
      groupPlanning: "Планирование",
      groupMaterials: "Материалы",
      groupGames: "Игры",
      groupWorkspace: "Рабочее пространство",
      groupSystem: "Система",
      profile: "Профиль",
    },
    nav: {
      home: "Главная",
      tools: "Инструменты",
      games: "Игры",
      projects: "Проекты",
      more: "Ещё",
      moreTitle: "Все разделы",
      close: "Закрыть",
      chat: "Чат",
    },
    common: {
      retry: "Повторить",
      cancel: "Отмена",
      save: "Сохранить",
      saving: "Сохранение...",
      saved: "Сохранено",
      delete: "Удалить",
      deleting: "Удаление...",
      edit: "Редактировать",
      copy: "Копировать",
      copied: "Скопировано",
      copyFailed: "Не удалось скопировать",
      download: "Скачать",
      print: "Печать",
      loading: "Загрузка...",
      generating: "Подготовка...",
      error: "Произошла ошибка",
      errorBody: "Не удалось выполнить действие. Попробуйте снова.",
      empty: "Пока нет данных",
      search: "Поиск",
      back: "Назад",
      open: "Открыть",
      close: "Закрыть",
      confirm: "Подтвердить",
      createdOn: "Дата создания",
      wordsCount: "слов",
      stageStructure: "Создаём структуру…",
      stageText: "Пишем текст…",
      stageTable: "Собираем таблицу…",
      stageSlides: "Готовим слайды…",
      notFoundTitle: "Страница не найдена",
      notFoundBody: "Ссылка устарела или страница перемещена. Продолжите с главной.",
      goDashboard: "В рабочее пространство",
      goHome: "На главную",
    },
    generator: {
      lessonData: "Данные урока",
      lessonDataHint: "Заполните обязательные поля и создайте результат.",
      requiredHint: "Обязательное поле",
      resultHere: "Результат появится здесь",
      resultHereHint: "Заполните форму и нажмите кнопку. Готовый материал можно отредактировать и сохранить.",
      editable: "Можно редактировать",
      keepSaved: "Сохраните, чтобы не потерять изменения.",
      materialReady: "Материал готов. При необходимости отредактируйте и сохраните.",
      generateFailed: "Не удалось создать материал.",
      invalidStructure: "Ответ возвращён в некорректной структуре.",
      emptyResult: "Результат не создан.",
      saveFirst: "Сначала создайте материал.",
      projectSaved: "Проект сохранён в «Мои проекты».",
      projectUpdated: "Изменения сохранены в проекте.",
      projectSaveFailed: "Не удалось сохранить проект.",
      projectNotFound: "Этот проект не найден или удалён.",
      copied: "Материал скопирован в буфер обмена.",
      docxReady: "Документ DOCX загружен.",
      docxFailed: "Не удалось создать документ DOCX.",
      pdfReady: "Документ PDF загружен.",
      pdfFailed: "Не удалось создать PDF. Попробуйте сохранить через окно печати.",
      pptxReady: "Презентация PPTX загружена.",
      pptxFailed: "Не удалось создать презентацию PPTX.",
      pdfViewMissing: "Не найдено представление документа для PDF.",
      serverNote: "Материал создаётся на сервере. API-ключ не передаётся в браузер.",
      signIn: "Войти в аккаунт",
      fieldSubject: "Предмет",
      fieldSubjectPh: "Например: История Казахстана",
      fieldGrade: "Класс",
      fieldGradePh: "7",
      fieldTopic: "Тема",
      fieldTopicPh: "Например: Образование Казахского ханства",
      fieldGoal: "Цель обучения",
      fieldGoalPh: "Введите цель обучения или оставьте поле пустым",
      fieldSlideCount: "Количество слайдов",
      fieldTaskCount: "Количество заданий",
      fieldQuizCount: "Количество вопросов",
      fieldStyle: "Стиль",
      fieldDifficulty: "Уровень сложности",
      styleModern: "Современный минимализм",
      styleScience: "Научный",
      styleKids: "Яркий, для детей",
      styleClassic: "Классический",
      diffEasy: "Лёгкий",
      diffMedium: "Средний",
      diffHard: "Сложный",
      slideLabel: "Слайд",
      questionLabel: "Вопрос",
      taskLabel: "Задание",
      sectionContent: "содержание",
      presentationTitle: "Создать презентацию",
      presentationDesc: "Подготовьте заголовок, краткое содержание и визуальную идею для каждого слайда.",
      tasksTitle: "Составить задания",
      tasksDesc: "Создайте задания разных форматов с правильным ответом и пояснением.",
      quizTitle: "Создать тест",
      quizDesc: "Подготовьте тест с ключом ответов и пояснениями.",
      plannerTitle: "Создать КСП",
      plannerDesc: "Составьте краткосрочный план по цели урока и цели обучения.",
      openLessonTitle: "Создать открытый урок",
      openLessonDesc: "Создайте сценарий интерактивного открытого урока с этапами и таймингом.",
      stageMinutes: "Этапы",
      editStages: "Редактирование этапов урока",
      editStagesHint: "После правок нажмите загрузку или сохранение. Сумма минут должна равняться общей длительности.",
      stageName: "Название этапа",
      minutes: "Минут",
      teacherAction: "Действия педагога",
      studentAction: "Действия ученика",
      assessment: "Оценивание",
      resources: "Ресурсы",
      planReady: "План готов. Отредактируйте и сохраните в проект.",
      planHere: "Ваш план откроется здесь",
      planHereHint: "Введите предмет, цель обучения и тему. Для точных вопросов прикрепите учебный материал.",
      timeMismatch: "Сумма минут этапов должна равняться общей длительности.",
      createPlanFirst: "Сначала создайте план.",
      educationLevel: "Уровень образования",
      schoolStudent: "Школьник",
      collegeStudent: "Студент колледжа",
      universityStudent: "Студент вуза",
      grade: "Класс",
      course: "Курс",
      choose: "Выберите",
      section: "Раздел",
      learningObjective: "Цель обучения",
      lessonObjective: "Цель урока",
      teacherName: "ФИО педагога",
      date: "Дата",
      duration: "Длительность урока (мин)",
      studentCount: "Количество учеников",
      openLessonFormat: "Формат открытого урока",
      technologies: "Технологии обучения",
      teachingMethods: "Методы обучения",
      assessmentMethods: "Методы оценивания",
      studentLevel: "Адаптация под уровень ученика",
      specialNeeds: "Адаптация ООП",
      comment: "Дополнительная информация",
      classLabel: "класс",
      courseLabel: "курс",
    },
    dashboard: {
      greeting: "Что подготовим сегодня?",
      subtitle: "Напишите тему — остальное подготовит платформа.",
      topicPlaceholder: "Напишите тему",
      start: "Создать",
      groupPlanning: "Планирование",
      groupMaterials: "Материалы",
      groupGames: "Игры",
      groupChat: "Чат",
      continueTitle: "Продолжить",
      continueEmpty: "Нет проектов для продолжения",
      continueEmptyHint: "Создайте первый материал — он появится здесь.",
      viewAll: "Смотреть все",
      toolPlanner: "КСП",
      toolPlannerBody: "Краткосрочный план: этапы, цели, оценивание и ресурсы.",
      toolOpenLesson: "Открытый урок",
      toolOpenLessonBody: "Сценарий интерактивного открытого урока.",
      toolPresentation: "Презентация",
      toolTasks: "Задания",
      toolQuiz: "Тест",
      toolImages: "Изображение",
      toolQuestions: "Вопросы",
      toolGames: "Игры",
      toolGamesBody: "Интерактивные игры для класса.",
      toolChat: "AI-помощник",
      toolChatBody: "Задайте вопрос об уроке.",
      recentCount: "проектов",
    },
    header: {
      workspace: "Рабочее пространство",
      search: "Поиск документов...",
      assistant: "AI-помощник",
      lightMode: "Включить светлую тему",
      darkMode: "Включить тёмную тему",
      notifications: "Уведомления",
      markAllRead: "Отметить все прочитанными",
      emptyNotifications: "Пока нет уведомлений.",
      teacher: "Учитель",
      admin: "Администратор",
      accountSettings: "Настройки аккаунта",
      signOut: "Выйти из аккаунта",
    },
    auth: {
      modes: {
        login: { title: "Добро пожаловать!", subtitle: "Войдите в рабочее пространство UstazLab.", button: "Войти в аккаунт" },
        register: { title: "Регистрация учителя", subtitle: "Создавайте ҚМЖ, планы уроков и материалы для открытых уроков с помощью AI.", button: "Зарегистрироваться" },
        forgot: { title: "Восстановление пароля", subtitle: "Мы отправим безопасную ссылку на вашу электронную почту.", button: "Отправить ссылку" },
        reset: { title: "Новый пароль", subtitle: "Установите новый пароль для аккаунта.", button: "Сохранить пароль" },
      },
      teacherWorkspace: "Рабочее пространство для учителей",
      platformBadge: "AI-платформа для учителей",
      heroTitle: "Планируйте уроки с уверенностью.",
      heroBody: "Планы уроков, открытые занятия, задания и учебные материалы — в одном безопасном пространстве.",
      fullName: "Имя и фамилия",
      namePlaceholder: "Введите имя",
      email: "Электронная почта",
      password: "Пароль",
      newPassword: "Новый пароль",
      passwordHint: "Не менее 8 символов",
      forgotPassword: "Забыли пароль?",
      processing: "Обработка...",
      noAccount: "Нет аккаунта?",
      hasAccount: "Уже есть аккаунт?",
      backToLogin: "Вернуться ко входу",
      supabaseUnavailable: "Для входа необходимо настроить Supabase URL и publishable key на сервере.",
      sessionUnavailable: "Не удалось проверить сессию. Попробуйте войти снова.",
      callbackInvalid: "Срок действия ссылки истёк или ссылка недействительна. Запросите её снова.",
      passwordTooShort: "Пароль должен содержать не менее 8 символов.",
      signupSuccess: "Регистрация прошла успешно. Перейдите по ссылке из письма, чтобы активировать аккаунт.",
      resetSent: "Если этот адрес зарегистрирован, на него отправлена ссылка для восстановления пароля.",
      passwordSaved: "Пароль обновлён. Переходим в рабочее пространство.",
      requestFailed: "Не удалось выполнить запрос.",
      footer: "© 2026 UstazLab · Для учителей Казахстана",
    },
    support: {
      badge: "Центр поддержки",
      title: "Мы готовы помочь",
      description: "Отправьте вопрос — ответы сохраняются на этой странице.",
      newRequest: "Новый запрос",
      myRequests: "Мои запросы",
      requestCount: "запросов",
      noRequests: "Запросов пока нет",
      noRequestsHint: "При необходимости создайте новый запрос.",
      newSupportRequest: "Новый запрос в поддержку",
      subject: "Тема",
      message: "Сообщение",
      subjectPlaceholder: "Например: вопрос о сохранении документа",
      messagePlaceholder: "Опишите проблему...",
      send: "Отправить",
      loading: "Загрузка данных поддержки...",
      open: "Открыт",
      closed: "Закрыт",
      noMessage: "Сообщений пока нет",
      queryOpen: "Запрос открыт",
      queryClosed: "Запрос закрыт",
      you: "Вы",
      team: "Служба поддержки",
      read: "Прочитано",
      delivered: "Доставлено",
      closedHint: "Запрос закрыт. При необходимости создайте новый.",
      chooseConversation: "Выберите запрос",
      chooseConversationHint: "Откройте диалог слева или создайте новый запрос.",
      pollingHint: "Сообщения сохраняются в базе, новые ответы проверяются автоматически.",
      sentNotice: "Сообщение отправлено в поддержку.",
      replyNotice: "Сообщение отправлено.",
      loadRequestsError: "Не удалось загрузить запросы поддержки.",
      loadMessagesError: "Не удалось загрузить сообщения.",
      sendRequestError: "Не удалось отправить запрос в поддержку.",
      sendMessageError: "Не удалось отправить сообщение.",
    },
    landing: {
      nav: {
        features: "Возможности",
        about: "О проекте",
        how: "Как это работает",
        audience: "Для кого",
        support: "Поддержка",
        login: "Войти",
        register: "Регистрация",
      },
      badge: "Образовательная платформа для учителей",
      title: "Планируйте уроки проще и системнее",
      description: "Создавайте планы уроков, открытые занятия и учебные материалы в одном рабочем пространстве. Для запросов к AI требуется аккаунт.",
      start: "Начать работу",
      explore: "Возможности платформы",
      proof: ["Личное рабочее пространство", "Сохранение и экспорт документов", "Запросы на казахском и русском"],
      featuresTitle: "Инструменты для учебной работы",
      featuresLead: "Основные процессы в одном месте — от подготовки материалов до их сохранения и повторного открытия.",
      features: [
        { title: "Создание ҚМЖ", body: "Создавайте планы уроков с учётом предмета, класса, темы и учебной цели, редактируйте и сохраняйте результат.", cta: "Создать ҚМЖ" },
        { title: "Открытый урок", body: "Планируйте этапы открытого урока и собирайте действия учителя и учеников в одном документе.", cta: "Запланировать урок" },
        { title: "AI и материалы", body: "AI-помощник, задания и учебные документы в одном рабочем пространстве. Доступность AI зависит от конфигурации сервера.", cta: "Посмотреть инструменты" },
      ],
      aboutTitle: "Для учителей Казахстана",
      aboutBody: "Создавайте ҚМЖ, готовьтесь к открытым урокам и храните материалы в личном рабочем пространстве. Проверяйте контент AI перед использованием на уроке.",
      howTitle: "Как это работает?",
      steps: [
        { title: "1. Войдите в аккаунт", body: "Зарегистрируйтесь, чтобы пользоваться личными документами и AI-инструментами." },
        { title: "2. Выберите инструмент", body: "Начните создавать план урока, открытое занятие или другой учебный материал." },
        { title: "3. Проверьте и сохраните", body: "Проверьте результат, отредактируйте и сохраните в рабочем пространстве." },
      ],
      audienceTitle: "Для кого?",
      audience: ["Учителям школ — для ежедневного планирования уроков", "Преподавателям колледжей — для подготовки предметных материалов", "Преподавателям вузов — для хранения учебных документов"],
      previewTitle: "План урока",
      previewAssistant: "AI-помощник по учёбе",
      faqTitle: "Частые вопросы",
      faq: [
        { question: "Нужен ли аккаунт?", answer: "Главная страница и информация о проекте открыты. Для личного пространства, AI и чата поддержки нужно войти." },
        { question: "Ответ AI всегда правильный?", answer: "Нет. Учителю следует проверить материал и оценить его соответствие учебной цели и фактам." },
        { question: "Почему AI может быть недоступен?", answer: "AI-запросы зависят от конфигурации Lareper API на сервере. При отсутствии конфигурации или сбое сервиса сайт покажет ошибку." },
      ],
      supportTitle: "Поддержать проект",
      supportBody: "Посмотрите способы поддержки проекта или отправьте обратную связь.",
      footer: "Рабочее пространство для планирования учебных материалов.",
    },
    games: {
      nav: "Игры",
      hubTitle: "Игры",
      hubSubtitle: "Интерактивные образовательные игры для вашего класса.",
      createCardTitle: "Создать игру",
      createCardBody: "Создайте интерактивную игру для своего класса.",
      createCardCta: "Создать игру",
      readyCardTitle: "Готовые игры",
      readyCardBody: "Выбирайте и запускайте готовые образовательные игры.",
      readyCardCta: "Смотреть игры",
      readyTitle: "Готовые игры",
      readySubtitle: "Выбирайте и запускайте готовые образовательные игры.",
      vowelsTitle: "Гласные и согласные звуки",
      vowelsDesc: "Выбери правильный цвет для каждой буквы слова: красный – гласная, синий – согласная.",
      play: "Играть",
      createTitle: "Создать игру",
      createSubtitle: "Подготовьте слова, проверьте их и поделитесь с классом.",
      gameType: "Тип игры",
      gameName: "Название игры",
      gameNamePlaceholder: "Введите название (необязательно)",
      grade: "Класс",
      category: "Категория",
      wordCount: "Количество слов",
      prepareWords: "Подготовить слова",
      preparingWords: "Готовим слова...",
      preview: "Предпросмотр слов",
      previewHint: "Проверьте все слова перед сохранением. При необходимости отредактируйте или замените.",
      addWord: "Добавить слово",
      addWordPlaceholder: "Новое слово (по-казахски)",
      edit: "Редактировать",
      remove: "Удалить",
      replace: "Заменить",
      save: "Сохранить",
      saved: "Игра сохранена.",
      copyLink: "Скопировать ссылку",
      linkCopied: "Ссылка скопирована.",
      copyFailed: "Не удалось скопировать ссылку.",
      delete: "Удалить",
      deleteConfirm: "Удалить игру?",
      deleteConfirmBody: "Это действие нельзя отменить. Ссылка на игру тоже перестанет работать.",
      cancel: "Отмена",
      confirmDelete: "Да, удалить",
      myGames: "Мои игры",
      myGamesEmpty: "Сохранённых игр пока нет",
      myGamesEmptyHint: "Создайте и сохраните свою первую игру.",
      loading: "Загрузка...",
      loadError: "Не удалось загрузить игры. Попробуйте снова.",
      saveError: "Не удалось сохранить игру. Попробуйте снова.",
      deleteError: "Не удалось удалить игру. Попробуйте снова.",
      generateError: "Не удалось подготовить слова. Попробуйте снова.",
      notFound: "Игра не найдена",
      notFoundHint: "Ссылка устарела или игра закрыта. Попросите учителя прислать новую ссылку.",
      backToGames: "Вернуться к играм",
      gameTitle: "Выбери цвет звука",
      progress: "Прогресс",
      legendVowel: "Красный – гласная",
      legendConsonant: "Синий – согласная",
      instruction: "Нажми на букву, чтобы сменить цвет",
      check: "Проверить",
      fillAll: "Раскрась все буквы",
      correct: "Верно! Отлично!",
      hasErrors: "Есть ошибки. Попробуй исправить",
      fix: "Исправить",
      nextWord: "Следующее слово",
      finish: "Посмотреть результат",
      result: "Результат",
      stars: "Звёзды",
      wordLabel: "Слово",
      aiUnavailable: "Слова взяты из готового банка.",
      correctWords: "Правильные слова",
      totalWords: "Всего слов",
      percent: "Правильных ответов",
      playAgain: "Играть снова",
      otherGame: "Другая игра",
      fullscreen: "На весь экран",
      exitFullscreen: "Выйти из полноэкранного режима",
      vowel: "гласная",
      consonant: "согласная",
      reset: "Сбросить",
      letterAria: "буква, цвет не выбран",
      letterAriaColored: "буква, цвет выбран",
      defaultTitle: "Гласные и согласные звуки",
      invalidWord: "Это слово не подходит",
      invalidWordHint: "Пишите только казахской кириллицей: без пробелов, цифр, ь и ъ.",
      emojiPicker: "Выбрать эмодзи",
      wordsReady: "Слова готовы!",
      loginToSave: "Войдите в аккаунт, чтобы сохранить",
      loginToSaveHint: "Чтобы сохранить игру и поделиться ссылкой, нужен аккаунт учителя.",
      loginToCreate: "Войдите в аккаунт учителя, чтобы создать игру.",
      publicLink: "Публичная ссылка",
      createdOn: "Дата создания",
      wordsCount: "слов",
      classLabel: "класс",
      wordEdited: "Слово изменено.",
      wordRemoved: "Слово удалено.",
      wordReplaced: "Слово заменено.",
      wordAdded: "Слово добавлено.",
      maxWords: "Можно добавить не более 20 слов.",
      categories: {
        mixed: "Смешанная",
        animals: "Животные",
        fruits: "Фрукты и овощи",
        school: "Школа",
        nature: "Природа",
        food: "Еда",
        transport: "Транспорт",
        home: "Дом и семья",
      },
      grades: {
        grade1: "1 класс",
        grade2: "2 класс",
        grade3: "3 класс",
        grade4: "4 класс",
      },
    },
    projectSupport: {
      back: "Главная",
      eyebrow: "Поддержка проекта",
      title: "Поддержать проект UstazLab",
      intro: "Узнайте о проекте, отправьте отзыв или посмотрите доступные способы поддержки.",
      projectTitle: "О проекте",
      projectBody: "UstazLab — AI-платформа для учителей Казахстана, помогающая готовить планы уроков и учебные материалы.",
      developerTitle: "О разработчике",
      developer: ["Dauren Nurbolat", "Студент Almaty Polytechnic College", "1-й курс"],
      talk: "Связаться с разработчиком",
      kaspi: "Поддержать через Kaspi",
      kaspiUnavailable: "Платёжные данные пока не добавлены",
      share: "Поделиться сайтом",
      feedback: "Обратная связь",
      copied: "Ссылка на сайт скопирована.",
      shared: "Открыто меню отправки.",
      copyFailed: "Не удалось скопировать ссылку.",
    },
  },
};

