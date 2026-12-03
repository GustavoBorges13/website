/* js/data.js
 * Portfolio data source (projects + wiki metadata)
 * Keep this file as "content only" (no DOM logic).
 */

window.projectsData = [
  {
    id: "academic-bot",
    featured: true,
    category: "cloud",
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
    featured: true,
    category: "cloud",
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
    id: "iot-dashboard",
    featured: true,
    category: "automation",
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
    id: "ti_automation",
    featured: true,
    category: "automation",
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
  },

  {
    id: "awesome-ufcat",
    featured: false,
    category: "cs",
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
    id: "lstm-nowcasting-solar",
    featured: false,
    category: "cs",
    titleKey: "projects.items.lstm_solar.title",
    shortKey: "projects.items.lstm_solar.short",
    tags: ["Python", "LSTM", "TensorFlow", "Flask", "Time Series"],
    thumb: "imagens/Projetos/lstm_solar/slide_15min.png",
    wiki: {
      titleKey: "wiki.items.lstm_solar.title",
      descKey: "wiki.items.lstm_solar.desc",
      techsKey: "wiki.items.lstm_solar.techs",
      highlightsKey: "wiki.items.lstm_solar.highlights",
      images: [
        "imagens/Projetos/lstm_solar/slide_15min.png",
        "imagens/Projetos/lstm_solar/slide_30min.png",
        "imagens/Projetos/lstm_solar/slide_1hora.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/lstm-nowcasting-solar" }
      ]
    }
  },

  {
    id: "vulkanapp-graphics-api",
    featured: false,
    category: "cs",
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
        "imagens/Projetos/vulkan_app/pipeline.png"
      ],
      links: [
        { textKey: "wiki.common.github", url: "https://github.com/GustavoBorges13/vulkanapp-graphics-api" }
      ]
    }
  },

  {
    id: "logicban",
    featured: false,
    category: "cs",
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
  }
];
