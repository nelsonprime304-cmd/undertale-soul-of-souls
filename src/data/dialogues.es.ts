import type { ChamberId, DialogueScript, EndingType, WorldState } from '../core/types.ts';

function romanTier(tier: number): string {
  const map: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, Math.floor(tier));
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function getDialogueScript(scriptId: string, state: WorldState): DialogueScript | null {
  const { route, tier } = state.soul;
  const tierStr = romanTier(tier);
  const flags = state.flags;

  switch (scriptId) {
    case 'intro_flowerbed':
      return {
        id: 'intro_flowerbed',
        lines: [
          {
            speaker: 'Narrador',
            portrait: 'frisk_soul',
            voice: 'narrator',
            text: '* Caíste sobre una cama de flores doradas. En tu pecho no late un solo corazón: arde un alma rojita, con otro corazón rojo encima y un halo carmesí girando despacio alrededor.',
          },
          {
            speaker: 'Flowey',
            portrait: 'flowey',
            voice: 'flowey',
            text: '¡Hola! Soy FLOWEY. ¡FLOWEY la flor! Vaya caída te diste, ¿eh? Eres nuevo en el Subsuelo, ¿verdad? Qué confuso debe ser... alguien tendrá que enseñarte cómo funciona este lugar—',
          },
          {
            speaker: 'Flowey',
            portrait: 'flowey_scared',
            voice: 'flowey',
            text: '...espera. Espera un segundo. ¿Qué ES eso que brilla sobre tu pecho? ¡¿Rojo encima de rojo?! No puede ser... acabas de borrar mi archivo de GUARDADO solo con abrir los ojos.',
          },
          {
            speaker: 'Narrador',
            portrait: 'flowey_evil',
            voice: 'narrator',
            text: '* Bajo los pétalos donde alguien lloró hace mucho tiempo, la tierra empieza a hervir en gotas blancas y espesas. Determinación Viral, buscando cuerpos que no saben sostenerla.',
          },
          {
            speaker: 'Flowey',
            portrait: 'flowey_evil',
            voice: 'flowey',
            text: 'Je... ¡JEJEJE! Qué gracioso. Seis niños cayeron antes que tú y ninguno pudo soportar este sitio... pero tú traes un «Alma de las Almas».',
          },
          {
            speaker: 'Flowey',
            portrait: 'flowey_evil',
            voice: 'flowey',
            text: 'La plaga ya despertó en las ocho salas. Veamos si ese resplandor imposible los salva... o si los reduce a polvo más rápido que yo. ¡Nos veremos ante la puerta!',
          },
          {
            speaker: 'Narrador',
            portrait: 'none',
            voice: 'narrator',
            text: '* Flowey se hunde entre las raíces con una risa demasiado aguda para ser valiente. Incluso en silencio, sientes tu Alma crecer segundo a segundo.',
          },
        ],
      };

    case 'enter_entrance':
      return {
        id: 'enter_entrance',
        lines: [
          {
            speaker: 'Toriel',
            portrait: 'toriel_worried',
            voice: 'toriel',
            text: '¡Oh, cielos! ¡Una criatura humana! Ven, acércate despacio y no toques ese viejo maniquí... el algodón comenzó a respirar hace una hora y no deja de derretirse.',
          },
          {
            speaker: 'Toriel',
            portrait: 'toriel',
            voice: 'toriel',
            text: 'Soy TORIEL, guardiana de las Ruinas. Antes de ti, seis niños caminaron bajo estos arcos morados... y creí haberlo visto todo. Pero hoy la piedra misma llora Determinación.',
          },
          {
            speaker: 'Toriel',
            portrait: 'toriel_worried',
            voice: 'toriel',
            text: 'Los cuerpos de monstruo están hechos de magia y polvo, mi niño. No fueron creados para guardar tanto deseo de vivir... cuando la fiebre los alcanza, se funden unos con otros.',
          },
          {
            speaker: 'Toriel',
            portrait: 'toriel_worried',
            voice: 'toriel',
            text: '...perdona que me detenga. Ese resplandor sobre tu cabeza... jamás vi un Alma con tantas capas de rojo. Es como si todas las promesas que perdí se hubieran negado a apagarse.',
          },
          {
            speaker: 'Toriel',
            portrait: 'toriel',
            voice: 'toriel',
            text:
              route === 'genocide'
                ? 'Te ruego que sostengas esa fuerza con manos suaves. Si el dolor te vuelve frío, ni siquiera estas paredes sobrevivirán.'
                : 'Quizá ese calor tuyo pueda enfriar al Maniquí sin lastimarlo. Iré adelante a encender el hogar y refugiar a los más pequeños.',
          },
        ],
      };

    case 'plaque_entrance':
      return {
        id: 'plaque_entrance',
        lines: [
          {
            speaker: 'Inscripción Antigua',
            portrait: 'none',
            voice: 'narrator',
            text: '* «Solo los intrépidos pueden proseguir. Los valientes y los insensatos no caminan por en medio.»',
          },
          {
            speaker: 'Inscripción Antigua',
            portrait: 'frisk_soul',
            voice: 'narrator',
            text: '* Más abajo, alguien talló con dedos temblorosos sobre el musgo: «Cuando la Determinación desborde al recipiente, seis ecos despertarán en uno solo. Que el Alma de las Almas recuerde cómo perdonar... antes de que todo se funda en silencio.»',
          },
        ],
      };

    case 'froggit_elder':
      return {
        id: 'froggit_elder',
        lines: [
          {
            speaker: 'Froggit Anciano',
            portrait: 'froggit',
            voice: 'froggit',
            text: 'Croac, croac. Qué maravilla ver un rostro que no se escurre hacia el suelo, humano. Antes la Determinación era educada: se quedaba guardada dentro de las almas y nadie se derretía a mitad de la merienda.',
          },
          {
            speaker: 'Froggit Anciano',
            portrait: 'froggit',
            voice: 'froggit',
            text: 'Desde esta mañana, esa espuma blanca se nos pega a las ancas. Si la fiebre sube demasiado, olvidamos dónde termina un Froggit y dónde empieza un Whimsun... es muy incómodo para conversar. Croac.',
          },
          {
            speaker: 'Froggit Anciano',
            portrait: 'froggit',
            voice: 'froggit',
            text: 'Pero tu luz roja sobre roja nos enfría el miedo. Si dejas salir su pulso sereno, la plaga retrocede; y si en un duelo nos hablas con calma y nos perdonas, hasta el más perdido recuerda su propio nombre.',
          },
          {
            speaker: 'Froggit Anciano',
            portrait: 'froggit',
            voice: 'froggit',
            text: 'Los pequeños también te miran buscando rumbo: si los llamas te seguirán, y si les señalas el aroma a canela del Hogar, correrán hacia Toriel. (Ah, y mi primo descubrió que los pedestales de piedra despiertan hogueras si les ofreces esperanza y oro... él solo quería sentarse en algo tibio. ¡Croac!)',
          },
        ],
      };

    case 'candy_bowl': {
      if (flags.candyTaken <= 0) {
        return {
          id: 'candy_bowl',
          lines: [
            {
              speaker: 'Cuenco de Caramelos',
              portrait: 'none',
              voice: 'narrator',
              text: '* Un pedestal sostiene un cuenco impecable con una nota escrita a mano: «Por favor, toma uno.» En medio de un derrumbe viral, alguien volvió para enderezar el cartel.',
              choices: [
                { label: 'Tomar un caramelo', actionId: 'take_candy', style: 'pacifist' },
                { label: 'Dejarlo intacto', actionId: 'noop' },
              ],
            },
          ],
        };
      }
      if (flags.candyTaken === 1) {
        return {
          id: 'candy_bowl',
          lines: [
            {
              speaker: 'Cuenco de Caramelos',
              portrait: 'none',
              voice: 'narrator',
              text: '* Ya tomaste uno... aunque huele a caramelo antiguo y a tarde sin plaga. Tus dedos dudan sobre el borde.',
              choices: [
                { label: 'Tomar otro caramelo', actionId: 'take_candy' },
                { label: 'Dejarlo intacto', actionId: 'noop', style: 'pacifist' },
              ],
            },
          ],
        };
      }
      if (flags.candyTaken === 2) {
        return {
          id: 'candy_bowl',
          lines: [
            {
              speaker: 'Cuenco de Caramelos',
              portrait: 'none',
              voice: 'narrator',
              text: '* Te sientes como la escoria de las Ruinas... aunque tu Alma de las Almas brilla tan fuerte que nadie se atreve a regañarte. El cuenco se tambalea.',
              choices: [
                { label: 'Tomar un caramelo más', actionId: 'take_candy', style: 'genocide' },
                { label: 'Dejarlo intacto', actionId: 'noop' },
              ],
            },
          ],
        };
      }
      return {
        id: 'candy_bowl',
        lines: [
          {
            speaker: 'Cuenco de Caramelos',
            portrait: 'none',
            voice: 'narrator',
            text: '* ¡Clanc! El cuenco cayó al suelo y rodó junto a las hojas moradas. Mira lo que has hecho. Incluso el halo carmesí parece mirar hacia otro lado.',
          },
        ],
      };
    }

    case 'spikes_intro':
      return {
        id: 'spikes_intro',
        lines: [
          {
            speaker: 'Narrador',
            portrait: 'none',
            voice: 'narrator',
            text: '* Antaño, Toriel tomaba de la mano a los niños humanos para cruzar este pasillo sin rasguños. Hoy las púas son la única frontera entre los refugios y la espuma viral.',
          },
          {
            speaker: 'Narrador',
            portrait: 'frisk_soul',
            voice: 'narrator',
            text: '* El viejo interruptor en la pared todavía responde con un chasquido metálico. Levantar las púas contiene a las Amalgamas; bajarlas abre paso a los rezagados.',
          },
        ],
      };

    case 'napstablook_meet': {
      const auraComment =
        route === 'genocide'
          ? 'oh... tu alma roja se siente tan fría... como entrar en una casa donde ya nadie dejó una nota... si te estorbo me vuelvo invisible ahora mismo...'
          : route === 'pacifist'
          ? 'oh... tu alma doble se siente tan tibia... como un suéter recién sacado de la secadora... perdón, qué comparación tan tonta...'
          : 'oh... tu alma roja encima de otra roja brilla un montón... casi me hace olvidar que llevo una hora mirando el techo... je...';

      if (flags.napstablookOutcome === 'spared') {
        return {
          id: 'napstablook_meet',
          lines: [
            {
              speaker: 'Napstablook',
              portrait: 'napstablook',
              voice: 'napstablook',
              text: 'oh... hola otra vez... subí un poquito el volumen del bajo espectral y las amalgamas se fueron confundidas... supongo que mi música sí sirve para algo... jeje...',
            },
          ],
        };
      }

      return {
        id: 'napstablook_meet',
        lines: [
          {
            speaker: 'Napstablook',
            portrait: 'napstablook',
            voice: 'napstablook',
            text: 'zzzz... zzzz... (¿ya dejó de gotear el pasillo?) ...oh. hola. los fantasmas no tenemos cuerpo que derretir, así que solo me tiré aquí a sentirme como basura con algo de ritmo.',
          },
          {
            speaker: 'Napstablook',
            portrait: 'napstablook',
            voice: 'napstablook',
            text: 'a veces ser inmune a una plaga solo significa quedarte despierto escuchando cómo todos los demás tienen miedo... pero bueno, no quería arruinarte el paseo...',
          },
          {
            speaker: 'Napstablook',
            portrait: 'napstablook',
            voice: 'napstablook',
            text: auraComment,
            choices: [
              {
                label: 'Escuchar su música / Duelo amistoso',
                actionId: 'start_battle:napstablook',
                style: 'pacifist',
              },
              { label: 'Dejarlo descansar', actionId: 'noop' },
            ],
          },
        ],
      };
    }

    case 'spider_sale_meet': {
      const greeting =
        flags.spiderOutcome === 'spared'
          ? 'Ahuhu~ ¡Nuestro benefactor del corazón carmesí! La sidra sigue humeando y nuestras tejedoras vigilan cada esquina para ti.'
          : route === 'genocide'
          ? 'Ahuhu... qué quieto está el pasillo detrás de tus botas. Si traes oro, cómpranos rápido y sigue. Si vienes a cortar seda, descubrirás que las arañas no olvidan.'
          : 'Ahuhu~ ¡Venta de Arañas abierta contra viento, polvo y Determinación Viral! Cada moneda ayuda a tejer puentes para las pequeñas que quedaron atrapadas en las ruinas bajas.';

      return {
        id: 'spider_sale_meet',
        lines: [
          {
            speaker: 'Enviada Arácnida',
            portrait: 'spider',
            voice: 'spider',
            text: `${greeting} (Oro actual: ${state.soul.gold}G)`,
            choices: [
              { label: 'Comprar Dona de Araña (15G)', actionId: 'buy_donut' },
              { label: 'Comprar Sidra de Araña (28G)', actionId: 'buy_cider' },
              ...(flags.spiderOutcome === 'pending'
                ? [
                    {
                      label: 'Enfrentar / Negociar con la Enviada',
                      actionId: 'start_battle:spider_envoy',
                      style: 'pacifist' as const,
                    },
                  ]
                : []),
              { label: 'Salir', actionId: 'noop' },
            ],
          },
        ],
      };
    }

    case 'balcony_intro': {
      const floweyLine =
        route === 'pacifist'
          ? '¿De verdad estás curando a cada criatura que te cruzas? ¡Qué desperdicio tan ridículo! Tienes un Alma Rango ' +
            tierStr +
            ' capaz de doblar el Subsuelo entero... y la usas como una manta tibia. ¡Veamos si ese Coloso te deja seguir fingiendo!'
          : route === 'genocide'
          ? '...ah. Mira cómo flota el polvo sobre la Ciudad Antigua. Alma Rango ' +
            tierStr +
            '... y ni siquiera temblaste. Cuando te miro, por un segundo juraría que eres... no. Eres algo todavía más vacío que yo.'
          : 'Jeje... ni santo ni verdugo, solo caminando sobre el borde del abismo con tu Alma Rango ' +
            tierStr +
            '. Qué bonito mirador, ¿no? Aquí abajo solía vivir un reino entero... hasta que aprendieron a tener miedo.';

      return {
        id: 'balcony_intro',
        lines: [
          {
            speaker: 'Narrador',
            portrait: 'none',
            voice: 'narrator',
            text: '* Te detienes en el Mirador de Pilares Antiguos. Muy abajo, las torres dormidas de la Ciudad Antigua brillan bajo una bruma violeta donde aún resuenan ecos de otro siglo.',
          },
          {
            speaker: 'Flowey',
            portrait: route === 'genocide' ? 'flowey_scared' : 'flowey_evil',
            voice: 'flowey',
            text: floweyLine,
          },
        ],
      };
    }

    case 'toriel_home_arrive': {
      if (flags.torielOutcome !== 'pending') {
        return {
          id: 'toriel_home_arrive',
          lines: [
            {
              speaker: 'Toriel',
              portrait: 'toriel',
              voice: 'toriel',
              text: 'La Puerta Pesada aguarda al final del corredor, mi niño. Si tu corazón necesita una pausa, siempre habrá tarta tibia y una silla junto al fuego.',
            },
          ],
        };
      }

      if (route === 'pacifist') {
        return {
          id: 'toriel_home_arrive',
          lines: [
            {
              speaker: 'Toriel',
              portrait: 'toriel',
              voice: 'toriel',
              text: '¡Has llegado, mi niño! Los pequeños que refugiaste en el Hogar no dejan de dibujar corazones rojos encima de otros corazones en las paredes.',
            },
            {
              speaker: 'Toriel',
              portrait: 'toriel_worried',
              voice: 'toriel',
              text: 'Seis veces despedí a un niño ante aquella Puerta Pesada... y seis veces la nieve me devolvió solo silencio. Aunque tu Alma brille como el alba, necesito saber que podrás volver intacto.',
              choices: [
                { label: 'Hablar y aceptar su prueba', actionId: 'start_battle:toriel', style: 'pacifist' },
                { label: 'Descansar un momento en el Hogar', actionId: 'rest_home' },
              ],
            },
          ],
        };
      }

      if (route === 'genocide') {
        return {
          id: 'toriel_home_arrive',
          lines: [
            {
              speaker: 'Toriel',
              portrait: 'toriel_sad',
              voice: 'toriel',
              text: '...detente ahí. La tarta aún está tibia en la mesa, y sin embargo el pasillo entero se quedó mudo. No fue la Determinación Viral quien los borró... fuiste tú.',
            },
            {
              speaker: 'Toriel',
              portrait: 'toriel_worried',
              voice: 'toriel',
              text: 'Ese halo carmesí tuyo ya alcanzó Rango ' +
                tierStr +
                '. Creí que protegía a una criatura asustada... pero ahora debo proteger al resto del Subsuelo de ti. No cruzarás esta puerta.',
              choices: [
                { label: 'Avanzar contra Toriel', actionId: 'start_battle:toriel', style: 'genocide' },
                { label: 'Retroceder un paso', actionId: 'noop' },
              ],
            },
          ],
        };
      }

      return {
        id: 'toriel_home_arrive',
        lines: [
          {
            speaker: 'Toriel',
            portrait: 'toriel_worried',
            voice: 'toriel',
            text: 'Has atravesado el Mirador y sigues en pie... pero miro el doble brillo de tu Alma y veo tanto alivio como heridas recientes.',
          },
          {
            speaker: 'Toriel',
            portrait: 'toriel',
            voice: 'toriel',
            text: 'No quiero alzar mi fuego contra otro niño, pero tampoco puedo abrir la Puerta Pesada sin conocer tu corazón. ¿Hablamos ahora, o deseas descansar primero?',
            choices: [
              { label: 'Enfrentar la prueba de Toriel', actionId: 'start_battle:toriel' },
              { label: 'Descansar un momento en el Hogar', actionId: 'rest_home' },
            ],
          },
        ],
      };
    }

    case 'heavy_door_approach': {
      if (flags.torielOutcome === 'pending') {
        return {
          id: 'heavy_door_approach',
          lines: [
            {
              speaker: 'Toriel',
              portrait: route === 'genocide' ? 'toriel_sad' : 'toriel_worried',
              voice: 'toriel',
              text:
                route === 'genocide'
                  ? 'No darás un solo paso hacia la nieve. Si deseas cruzar la Puerta Pesada con esas manos, tendrás que atravesarme primero.'
                  : 'Espera, mi niño. Más allá de esta puerta la plaga podría devorar todo el Subsuelo... y no soportaría perder a un séptimo niño. Demuéstrame la verdad de tu Alma.',
            },
          ],
          onCompleteAction: 'start_battle:toriel',
        };
      }

      if (flags.floweyOutcome === 'pending') {
        return {
          id: 'heavy_door_approach',
          lines: [
            {
              speaker: 'Narrador',
              portrait: 'none',
              voice: 'narrator',
              text: '* En cuanto tus dedos rozan el relieve de la Runa Delta, las losas se quiebran y un nudo palpitante de raíces blancas sella el umbral.',
            },
            {
              speaker: 'Flowey',
              portrait: route === 'genocide' ? 'flowey_scared' : 'flowey_evil',
              voice: 'flowey',
              text:
                route === 'genocide'
                  ? '¡N-no! ¡No puedes llevarte este mundo y dejarme atrás otra vez! ¡Si bebo cada raíz de las Ruinas ahora mismo, volveré a sentir algo... y recuperaré MI GUARDADO!'
                  : '¡JAJAJAJA! ¿Pensaste que la puerta te dejaría ir tan feliz? ¡Cada gota de Determinación Viral regresa a su raíz! ¡Entrégame ese ALMA DE LAS ALMAS!',
            },
          ],
          onCompleteAction: 'start_battle:flowey_root',
        };
      }

      return {
        id: 'heavy_door_approach',
        lines: [
          {
            speaker: 'Puerta Pesada',
            portrait: 'frisk_soul',
            voice: 'narrator',
            text:
              route === 'pacifist'
                ? '* La Puerta Pesada resuena como una campana dulce ante tu Alma de las Almas (Rango ' +
                  tierStr +
                  '). Al otro lado, una brisa limpia de nieve aguarda sin miedo.'
                : route === 'genocide'
                ? '* La Puerta Pesada tiembla bajo el peso de tu Alma Carmesí (Rango ' +
                  tierStr +
                  '). Detrás de ti no queda una sola voz para despedirte.'
                : '* La Puerta Pesada cede con un suspiro antiguo. Las Ruinas conservan la marca imborrable de lo que decidiste salvar... y de lo que dejaste atrás.',
            choices: [
              {
                label: 'Cruzar la Puerta Pesada',
                actionId: 'trigger_ending',
                style:
                  route === 'genocide'
                    ? 'genocide'
                    : route === 'pacifist'
                    ? 'pacifist'
                    : 'default',
              },
              { label: 'Permanecer en las Ruinas', actionId: 'noop' },
            ],
          },
        ],
      };
    }

    case 'after_dummy':
      return {
        id: 'after_dummy',
        lines:
          flags.dummyOutcome === 'killed'
            ? [
                {
                  speaker: 'Narrador',
                  portrait: 'frisk_soul',
                  voice: 'narrator',
                  text: '* Solo quedan hilachas cenicientas y una chispa roja que se enrosca alrededor de tu corazón. El silencio de la entrada se vuelve más hondo.',
                },
              ]
            : [
                {
                  speaker: 'Narrador',
                  portrait: 'dummy',
                  voice: 'narrator',
                  text: '* La espuma blanca se evapora y el Maniquí vuelve a ser algodón tibio y tranquilo. Tu Alma de las Almas exhala una onda serena que ilumina los arcos.',
                },
              ],
      };

    case 'after_napstablook':
      return {
        id: 'after_napstablook',
        lines:
          flags.napstablookOutcome === 'killed'
            ? [
                {
                  speaker: 'Napstablook',
                  portrait: 'napstablook',
                  voice: 'napstablook',
                  text: 'oh... no pasa nada... solo bajé mi barra para no arruinarte el momento... igual iba a flotar hacia otra esquina... adiós...',
                },
              ]
            : [
                {
                  speaker: 'Napstablook',
                  portrait: 'napstablook',
                  voice: 'napstablook',
                  text: 'gracias por quedarte un ratito con alguien que no puede derretirse... pondré mi pista más ruidosa si vuelven las amalgamas... cuida ese corazón doble...',
                },
              ],
      };

    case 'after_spider':
      return {
        id: 'after_spider',
        lines:
          flags.spiderOutcome === 'killed'
            ? [
                {
                  speaker: 'Narrador',
                  portrait: 'none',
                  voice: 'narrator',
                  text: '* Los hilos violetas se sueltan del techo uno por uno. Una araña diminuta deja una flor seca sobre el polvo del mostrador y desaparece entre las grietas.',
                },
              ]
            : [
                {
                  speaker: 'Enviada Arácnida',
                  portrait: 'spider',
                  voice: 'spider',
                  text: 'Ahuhu~ ¡Sabía que un Alma tan brillante tendría buen gusto! Mis exploradoras tejerán a tu lado, y siempre habrá una taza de sidra tibia esperándote aquí.',
                },
              ],
      };

    case 'after_toriel':
      return {
        id: 'after_toriel',
        lines:
          flags.torielOutcome === 'killed'
            ? [
                {
                  speaker: 'Toriel',
                  portrait: 'toriel_sad',
                  voice: 'toriel',
                  text: '...qué frío... hace ahora en el Hogar... mi niño... si tan solo hubieras soltado ese filo... cuídate, aun así...',
                },
                {
                  speaker: 'Narrador',
                  portrait: 'frisk_soul',
                  voice: 'narrator',
                  text: '* Un manto de polvo blanco cae despacio sobre la alfombra morada. Tu Alma de las Almas arde con un rojo tan espeso que borra cualquier sombra.',
                },
              ]
            : [
                {
                  speaker: 'Toriel',
                  portrait: 'toriel',
                  voice: 'toriel',
                  text: 'Gracias por no soltar mi mano, mi niño. Por primera vez en tantos años no siento miedo al mirar la Puerta Pesada. Cuidaré de los refugiados mientras cierras la raíz de la plaga.',
                },
              ],
      };

    case 'after_flowey':
      return {
        id: 'after_flowey',
        lines:
          flags.floweyOutcome === 'killed'
            ? [
                {
                  speaker: 'Narrador',
                  portrait: 'frisk_soul',
                  voice: 'narrator',
                  text: '* El último tallo se quiebra sin dejar rastro. Ya no queda nadie en las Ruinas capaz de recordar tu GUARDADO. La Puerta Pesada se abre ante tu silencio.',
                },
              ]
            : [
                {
                  speaker: 'Flowey',
                  portrait: 'flowey_scared',
                  voice: 'flowey',
                  text: '...idiota. ¿Por qué no me aplastaste cuando tuviste la oportunidad? Las raíces... están dejando de arder. Solo... cruza esa estúpida puerta antes de que vuelva a odiarte.',
                },
              ],
      };

    default:
      return null;
  }
}

export function getSavePointMessage(chamberId: ChamberId, state: WorldState): string {
  const { route, tier } = state.soul;
  const tierStr = romanTier(tier);
  const remaining = Math.max(0, state.flags.ruinsPopulationRemaining);

  if (route === 'genocide') {
    if (remaining <= 0) {
      return `* Pero nadie vino. Tu Alma de las Almas (Rango ${tierStr}) ocupa todo el silencio. Determinación.`;
    }
    return `* Quedan ${remaining} almas temblando en las Ruinas. Tu Alma Rango ${tierStr} no conoce pausa. Determinación.`;
  }

  const pacifistLines: Record<ChamberId, string> = {
    flowerbed: `* Los pétalos dorados respiran al compás de tu Alma Rango ${tierStr}. El comienzo ya no duele. Te llena de Determinación.`,
    entrance: `* Las hojas carmesí caen suaves donde seis niños caminaron antes que tú. Tu Alma Rango ${tierStr} protege este umbral. Te llena de Determinación.`,
    spikes: `* El viejo acero descansa y la piedra morada recupera su calma. Tu Alma Rango ${tierStr} enfría la fiebre. Te llena de Determinación.`,
    froggit_hall: `* El coro de Froggits croa sin miedo por primera vez desde el alba. Tu Alma Rango ${tierStr} ilumina la sala. Te llena de Determinación.`,
    napstablook: `* Una melodía espectral flota sin derretirse bajo la luz violeta. Tu Alma Rango ${tierStr} resuena en paz. Te llena de Determinación.`,
    spider_sale: `* El aroma a sidra tibia y seda intacta envuelve las paredes. Tu Alma Rango ${tierStr} crece con gratitud. Te llena de Determinación.`,
    balcony: `* Muy abajo, la Ciudad Antigua duerme bajo una bruma serena. Tu Alma Rango ${tierStr} sostiene su recuerdo. Te llena de Determinación.`,
    toriel_home: `* El aroma a tarta de caramelo y canela abraza a cada refugiado del Hogar. Tu Alma Rango ${tierStr} te llena de Determinación.`,
  };

  const neutralLines: Record<ChamberId, string> = {
    flowerbed: `* Las flores doradas conservan gotas secas de espuma blanca. Tu Alma Rango ${tierStr} recuerda cómo empezó todo. Te llena de Determinación.`,
    entrance: `* Entre hojas otoñales y grietas recientes, las Ruinas aguardan tu próximo paso. Tu Alma Rango ${tierStr} te llena de Determinación.`,
    spikes: `* Piedra, púas y Determinación contenida a duras penas. Tu Alma Rango ${tierStr} sostiene un frágil equilibrio. Te llena de Determinación.`,
    froggit_hall: `* Algunos monstruos te sonríen; otros miden la distancia desde los pilares. Tu Alma Rango ${tierStr} te llena de Determinación.`,
    napstablook: `* El silencio del claro pesa un poco menos junto a esta luz dorada. Tu Alma Rango ${tierStr} te llena de Determinación.`,
    spider_sale: `* Entre hilos tensos y sombras, el trato con las arañas sigue firme. Tu Alma Rango ${tierStr} te llena de Determinación.`,
    balcony: `* El viento del abismo trae ceniza y promesas a medias desde la Ciudad Antigua. Tu Alma Rango ${tierStr} te llena de Determinación.`,
    toriel_home: `* La luz tibia del Hogar tiembla frente a la Puerta Pesada. Tu Alma Rango ${tierStr} te llena de Determinación.`,
  };

  return route === 'pacifist' ? pacifistLines[chamberId] : neutralLines[chamberId];
}

export function buildEndingNarrative(
  type: EndingType,
  state: WorldState
): {
  title: string;
  subtitle: string;
  paragraphs: string[];
  epilogueNotes: string[];
} {
  const tierStr = romanTier(state.soul.tier);
  const purified = Object.values(state.chambers).filter((c) => c.purified).length;
  const totalChambers = Object.keys(state.chambers).length;
  const survivors = state.units.filter(
    (u) =>
      u.alive &&
      (u.faction === 'ally' || u.faction === 'civilian' || u.faction === 'boss_neutral')
  ).length;

  if (type === 'pacifist_dawn') {
    return {
      title: 'AMANECER DEL ALMA DE LAS ALMAS',
      subtitle: 'Final Pacifista Verdadero · Las Ruinas Purificadas',
      paragraphs: [
        'Al abrir la Puerta Pesada, el halo carmesí de tu Alma de las Almas —rojo sobre rojo, sin una sola chispa de rencor— se desplegó como una aurora tibia por las ocho cámaras.',
        'La Determinación Viral se enfrió hasta volverse rocío limpio sobre los ladrillos morados. Cada monstruo que temía perder su rostro recuperó su nombre, su forma y la risa de sus vecinos.',
        'Toriel sostuvo tu mano un instante en el umbral mientras Froggits, arañitas y la música suave de Napstablook despedían tus pasos hacia la nieve de Snowdin. Incluso las raíces de Flowey quedaron quietas, incapaces de olvidar el calor que les ofreciste.',
      ],
      epilogueNotes: [
        `Tu Alma de las Almas ascendió hasta Rango ${tierStr}, probando que el poder imposible puede sanar sin destruir.`,
        `${purified} de ${totalChambers} cámaras quedaron purificadas y ${survivors} habitantes siguen a salvo en las Ruinas.`,
        state.flags.napstablookOutcome === 'spared'
          ? 'Napstablook grabó un casete titulado «rojo sobre rojo (para acostarse en el suelo)».'
          : 'Un ritmo espectral aún calma las noches de quienes cruzan el Claro.',
        state.flags.spiderOutcome === 'spared'
          ? 'La Venta de Arañas sirvió sidra caliente gratis a todos los refugiados del Hogar.'
          : 'Los hilos violetas siguen resguardando las esquinas más frías de las Ruinas.',
      ],
    };
  }

  if (type === 'genocide_heart') {
    return {
      title: 'CORAZÓN CARMESÍ ABSOLUTO',
      subtitle: 'Final Genocida · El Trono Vacío de la Determinación',
      paragraphs: [
        'La Puerta Pesada no se abrió: cedió bajo la presión de un Alma demasiado vasta para las paredes que intentaban contenerla. Detrás de ti, las Ruinas no conservan ni plaga ni canción; solo polvo quieto bajo arcos mudos.',
        'La Determinación Viral no pudo fundirte porque tú resultaste ser una corriente mucho más voraz. Cada minuto, cada duelo y cada corte forjaron un corazón rojo sobre rojo que sobrescribió el destino entero del Subsuelo.',
        'Al otro lado del umbral, la nieve de Snowdin empieza a derretirse antes siquiera de que pises el sendero. Nadie vendrá a recibirte... y aun así, sigues caminando.',
      ],
      epilogueNotes: [
        `Tu Alma de las Almas alcanzó Rango ${tierStr} con LV ${state.soul.lv} y ${state.soul.killsCount} bajas.`,
        state.flags.torielOutcome === 'killed'
          ? 'La tarta de caramelo y canela se enfrió en una casa cuyo fuego nadie volverá a encender.'
          : 'El Hogar quedó en un silencio inmóvil tras tu partida.',
        state.flags.floweyOutcome === 'killed'
          ? 'El antiguo dueño del archivo de GUARDADO dejó de existir; la línea temporal te pertenece sin rivales.'
          : 'Las raíces marchitas huyeron a lo más hondo para no cruzarse jamás con tu brillo.',
      ],
    };
  }

  return {
    title: 'CICATRICES DE DETERMINACIÓN',
    subtitle: 'Final Neutral · Un Equilibrio Frágil',
    paragraphs: [
      'Cruzaste la Puerta Pesada dejando atrás unas Ruinas marcadas para siempre. Salvaste a quienes pudiste sostener y golpeaste cuando el avance de la plaga no te dejó tregua.',
      'La Determinación Viral retrocedió frente a la fuerza de tu Alma de las Almas, aunque sus vetas blancas aún brillan entre las piedras como memoria de lo cerca que estuvo todo de disolverse.',
      'El Subsuelo entero pronto murmurará sobre un niño con doble corazón carmesí: ni un milagro intocable ni una tormenta sin clemencia, sino alguien que cargó con el peso exacto de cada decisión.',
    ],
    epilogueNotes: [
      `Alcanzaste Alma Rango ${tierStr} · LV ${state.soul.lv} · ${purified}/${totalChambers} cámaras purificadas.`,
      `${survivors} habitantes permanecen en las Ruinas reconstruyendo el santuario.`,
      state.flags.torielOutcome === 'spared'
        ? 'Toriel mantiene abiertas las puertas del Hogar y mira cada noche hacia la Puerta Pesada.'
        : 'Sin su guardiana, los sobrevivientes custodian el umbral por turnos silenciosos.',
      'Tal vez en otro GUARDADO exista un sendero sin una sola pérdida... o uno todavía más oscuro.',
    ],
  };
}
