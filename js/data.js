/* js/data.js
 * Portfolio data source (projects + wiki metadata)
 * Keep this file as "content only" (no DOM logic).
 */

window.projectsData = [
  {
    id: "mini-climatizador-portatil-3d",
    category: "hardware",
    createdAt: "2026-12",
    titleKey: "projects.items.mini_climatizador.title",
    shortKey: "projects.items.mini_climatizador.short",
    tags: ["Onshape 3D", "3D Printing", "PLA", "PWM 12V", "Hardware"],
    thumb: "imagens/Projetos/mini_climatizador/visao_onshape_montagem.png",
    wiki: {
      titleKey: "wiki.items.mini_climatizador.title",
      descKey: "wiki.items.mini_climatizador.desc",
      techsKey: "wiki.items.mini_climatizador.techs",
      highlightsKey: "wiki.items.mini_climatizador.highlights",
      images: [
        "imagens/Projetos/mini_climatizador/visao_onshape_montagem.png",
        "imagens/Projetos/mini_climatizador/prototipo_fisico.png",
        "imagens/Projetos/mini_climatizador/visao_explodida.png",
        "imagens/Projetos/mini_climatizador/diagrama_eletrico.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/mini-climatizador-portatil-3d" },
        { textKey: "wiki.common.slides", url: "https://github.com/GustavoBorges13/mini-climatizador-portatil-3d/blob/main/docs/apresentacao/Apresentacao_Mini_Climatizador_Final.pdf" }
      ]
    }
  },

  {
    id: "penguin-counting-hog-svm-vgg16",
    category: "ai",
    createdAt: "2026-07",
    titleKey: "projects.items.penguin_counting.title",
    shortKey: "projects.items.penguin_counting.short",
    tags: ["Python", "VGG-16 CNN", "HOG + SVM", "Computer Vision"],
    thumb: "imagens/Projetos/penguin_counting/resultado_oxford_3.jpg",
    wiki: {
      titleKey: "wiki.items.penguin_counting.title",
      descKey: "wiki.items.penguin_counting.desc",
      techsKey: "wiki.items.penguin_counting.techs",
      highlightsKey: "wiki.items.penguin_counting.highlights",
      images: [
        "imagens/Projetos/penguin_counting/resultado_oxford_3.jpg",
        "imagens/Projetos/penguin_counting/resultado_oxford_2.jpg",
        "imagens/Projetos/penguin_counting/slide_11_vgg16_multitask.jpg",
        "imagens/Projetos/penguin_counting/processo_IA_CNN.png",
        "imagens/Projetos/penguin_counting/pipeline_treino_SVM.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/penguin-counting-hog-svm-vgg16" },
        { textKey: "wiki.common.report", url: "https://github.com/GustavoBorges13/penguin-counting-hog-svm-vgg16/blob/main/Trabalho-PDI_gustavo.pdf" }
      ]
    }
  },

  {
    id: "lstm-nowcasting-solar",
    category: "ai",
    createdAt: "2026-07",
    titleKey: "projects.items.lstm_solar.title",
    shortKey: "projects.items.lstm_solar.short",
    tags: ["Python", "LSTM", "Deep Learning", "Flask", "Time Series"],
    thumb: "imagens/Projetos/lstm_solar/slide_15min.png",
    wiki: {
      titleKey: "wiki.items.lstm_solar.title",
      descKey: "wiki.items.lstm_solar.desc",
      techsKey: "wiki.items.lstm_solar.techs",
      highlightsKey: "wiki.items.lstm_solar.highlights",
      images: [
        "imagens/Projetos/lstm_solar/slide_01.jpg",
        "imagens/Projetos/lstm_solar/slide_03.jpg",
        "imagens/Projetos/lstm_solar/slide_04.jpg",
        "imagens/Projetos/lstm_solar/slide_05.jpg",
        "imagens/Projetos/lstm_solar/slide_06.jpg",
        "imagens/Projetos/lstm_solar/slide_07.jpg",
        "imagens/Projetos/lstm_solar/slide_08.jpg",
        "imagens/Projetos/lstm_solar/slide_09.jpg",
        "imagens/Projetos/lstm_solar/slide_10.jpg",
        "imagens/Projetos/lstm_solar/slide_11.jpg",
        "imagens/Projetos/lstm_solar/slide_12.jpg",
        "imagens/Projetos/lstm_solar/slide_13.jpg",
        "imagens/Projetos/lstm_solar/slide_14.jpg",
        "imagens/Projetos/lstm_solar/slide_15.jpg",
        "imagens/Projetos/lstm_solar/slide_16.jpg",
        "imagens/Projetos/lstm_solar/slide_17.jpg",
        "imagens/Projetos/lstm_solar/slide_18.jpg",
        "imagens/Projetos/lstm_solar/slide_15min.png",
        "imagens/Projetos/lstm_solar/slide_30min.png",
        "imagens/Projetos/lstm_solar/slide_1hora.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/lstm-nowcasting-solar" },
        { textKey: "wiki.common.report", url: "https://github.com/GustavoBorges13/lstm-nowcasting-solar/blob/main/Trabalho-IA_gustavo.pdf" }
      ]
    }
  },

  {
    id: "awesome-ufcat",
    category: "software",
    createdAt: "2026-05",
    titleKey: "projects.items.awesome_ufcat.title",
    shortKey: "projects.items.awesome_ufcat.short",
    tags: ["Open Source", "GitHub Pages", "Privacy Tool", "Community"],
    thumb: "imagens/Projetos/awesome_ufcat/ufcat_logo.png",
    wiki: {
      titleKey: "wiki.items.awesome_ufcat.title",
      descKey: "wiki.items.awesome_ufcat.desc",
      techsKey: "wiki.items.awesome_ufcat.techs",
      highlightsKey: "wiki.items.awesome_ufcat.highlights",
      images: [
        "imagens/Projetos/awesome_ufcat/ufcat_logo.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/awesome-ufcat" },
        { textKey: "wiki.common.preview", url: "https://gustavoborges13.github.io/awesome-ufcat/" }
      ],
      statusCheckUrl: "https://gustavoborges13.github.io/awesome-ufcat/"
    }
  },

  {
    id: "iot-dashboard",
    category: "hardware",
    createdAt: "2026-01",
    titleKey: "projects.items.iot.title",
    shortKey: "projects.items.iot.short",
    tags: ["C++", "WebSockets", "JavaScript", "ESP", "IoT"],
    thumb: "imagens/Projetos/iot_project_1/img_1.png",
    wiki: {
      titleKey: "wiki.items.iot.title",
      descKey: "wiki.items.iot.desc",
      techsKey: "wiki.items.iot.techs",
      highlightsKey: "wiki.items.iot.highlights",
      images: [
        "imagens/Projetos/iot_project_1/video_1.gif",
        "imagens/Projetos/iot_project_1/video_2.gif",
        "imagens/Projetos/iot_project_1/img_1.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/iot_projeto_1" }
      ]
    }
  },

  {
    id: "academic-bot",
    category: "cloud",
    createdAt: "2025-11",
    titleKey: "projects.items.academic_bot.title",
    shortKey: "projects.items.academic_bot.short",
    tags: ["Python", "Docker", "RabbitMQ", "MongoDB", "FastAPI"],
    thumb: "imagens/Projetos/academic_bot/architecture.png",
    wiki: {
      titleKey: "wiki.items.academic_bot.title",
      descKey: "wiki.items.academic_bot.desc",
      techsKey: "wiki.items.academic_bot.techs",
      highlightsKey: "wiki.items.academic_bot.highlights",
      images: [
        "imagens/Projetos/academic_bot/architecture.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/academic-bot" }
      ]
    }
  },

  {
    id: "minecraft_server",
    category: "cloud",
    createdAt: "2025-11",
    titleKey: "projects.items.mc.title",
    shortKey: "projects.items.mc.short",
    tags: ["Python", "Oracle Cloud", "Linux", "Cloudflared"],
    thumb: "imagens/Projetos/minecraft_server/tela_inicial.png",
    wiki: {
      titleKey: "wiki.items.mc.title",
      descKey: "wiki.items.mc.desc",
      techsKey: "wiki.items.mc.techs",
      highlightsKey: "wiki.items.mc.highlights",
      images: [
        "imagens/Projetos/minecraft_server/login.png",
        "imagens/Projetos/minecraft_server/tela_inicial.png",
        "imagens/Projetos/minecraft_server/tela_arquivos.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13" }
      ]
    }
  },

  {
    id: "logicban",
    category: "software",
    createdAt: "2025-03",
    titleKey: "projects.items.logicban.title",
    shortKey: "projects.items.logicban.short",
    tags: ["Java", "Game Dev", "Graphics2D", "Puzzle"],
    thumb: "imagens/Projetos/logicban/thumb.png",
    wiki: {
      titleKey: "wiki.items.logicban.title",
      descKey: "wiki.items.logicban.desc",
      techsKey: "wiki.items.logicban.techs",
      highlightsKey: "wiki.items.logicban.highlights",
      images: [
        "imagens/Projetos/logicban/inicio.gif",
        "imagens/Projetos/logicban/fase1.gif",
        "imagens/Projetos/logicban/fase2.gif",
        "imagens/Projetos/logicban/fase3.gif",
        "imagens/Projetos/logicban/fase4.gif"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/LogicBan" },
        { textKey: "wiki.common.release", url: "https://github.com/GustavoBorges13/LogicBan/releases/tag/v2.2.1" }
      ]
    }
  },

  {
    id: "vulkanapp-graphics-api",
    category: "software",
    createdAt: "2024-09",
    titleKey: "projects.items.vulkan_app.title",
    shortKey: "projects.items.vulkan_app.short",
    tags: ["Vulkan SDK", "Python", "Docker", "GLSL", "Graphics"],
    thumb: "imagens/Projetos/vulkan_app/pipeline.png",
    wiki: {
      titleKey: "wiki.items.vulkan_app.title",
      descKey: "wiki.items.vulkan_app.desc",
      techsKey: "wiki.items.vulkan_app.techs",
      highlightsKey: "wiki.items.vulkan_app.highlights",
      images: [
        "imagens/Projetos/vulkan_app/pipeline.png",
        "imagens/Projetos/vulkan_app/slide_cover.png",
        "imagens/Projetos/vulkan_app/slide_pipeline.png",
        "imagens/Projetos/vulkan_app/slide_spirv.png",
        "imagens/Projetos/vulkan_app/slide_render.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/vulkanapp-graphics-api" },
        { textKey: "wiki.common.wiki", url: "https://github.com/GustavoBorges13/vulkanapp-graphics-api/wiki" }
      ]
    }
  },

  {
    id: "ti_automation",
    category: "software",
    createdAt: "2022-12",
    titleKey: "projects.items.ti.title",
    shortKey: "projects.items.ti.short",
    tags: ["Java", "Automation", "Word/PDF", "Excel"],
    thumb: "imagens/hpe_ti/img_1.png",
    wiki: {
      titleKey: "wiki.items.ti.title",
      descKey: "wiki.items.ti.desc",
      techsKey: "wiki.items.ti.techs",
      highlightsKey: "wiki.items.ti.highlights",
      images: [
        "imagens/hpe_ti/img_1.png",
        "imagens/hpe_ti/img_2.png",
        "imagens/hpe_ti/img_3.png",
        "imagens/hpe_ti/img_4.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/Conversor_XLSX-PDF" },
        { textKey: "wiki.common.report", url: "arquivos/hpe_ti/relatorio_projeto.pdf", download: true }
      ]
    }
  }
];
