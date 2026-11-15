export type Locale = "kk" | "ru";

type TranslationSet = {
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
    projects: string;
    workspace: string;
    support: string;
    settings: string;
    admin: string;
  };
  sidebar: {
    menu: string;
    description: string;
    openAssistant: string;
    closeMenu: string;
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
      projects: "Менің жобаларым",
      workspace: "Жұмыс кеңістігі",
      support: "Қолдау орталығы",
      settings: "Баптаулар",
      admin: "Әкімші панелі",
    },
    sidebar: {
      menu: "МӘЗІР",
      description: "Сабақ материалдарын бір жұмыс кеңістігінде дайындаңыз.",
      openAssistant: "AI көмекшіні ашу",
      closeMenu: "Мәзірді жабу",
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
        login: { title: "Қош келдіңіз!", subtitle: "OPEN LESSON AI жұмыс кеңістігіне кіріңіз.", button: "Аккаунтқа кіру" },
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
      footer: "© 2026 OPEN LESSON AI · Қазақстан мұғалімдеріне арналған",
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
    projectSupport: {
      back: "Басты бет",
      eyebrow: "Жобаға қолдау",
      title: "OPEN LESSON AI жобасын қолдаңыз",
      intro: "Жоба туралы ақпаратпен танысып, кері байланыс жіберіңіз немесе қолдау тәсілдерін қараңыз.",
      projectTitle: "Жоба туралы",
      projectBody: "OPEN LESSON AI — Қазақстан мұғалімдеріне сабақ жоспарлары мен оқу материалдарын әзірлеуге арналған AI платформасы.",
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
      projects: "Мои проекты",
      workspace: "Рабочее пространство",
      support: "Поддержка",
      settings: "Настройки",
      admin: "Панель администратора",
    },
    sidebar: {
      menu: "МЕНЮ",
      description: "Создавайте учебные материалы в одном рабочем пространстве.",
      openAssistant: "Открыть AI-помощника",
      closeMenu: "Закрыть меню",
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
        login: { title: "Добро пожаловать!", subtitle: "Войдите в рабочее пространство OPEN LESSON AI.", button: "Войти в аккаунт" },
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
      footer: "© 2026 OPEN LESSON AI · Для учителей Казахстана",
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
    projectSupport: {
      back: "Главная",
      eyebrow: "Поддержка проекта",
      title: "Поддержать проект OPEN LESSON AI",
      intro: "Узнайте о проекте, отправьте отзыв или посмотрите доступные способы поддержки.",
      projectTitle: "О проекте",
      projectBody: "OPEN LESSON AI — AI-платформа для учителей Казахстана, помогающая готовить планы уроков и учебные материалы.",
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

