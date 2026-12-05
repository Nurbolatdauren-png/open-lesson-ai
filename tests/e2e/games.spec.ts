import { test, expect } from "@playwright/test";
import { readyGames } from "../../src/lib/games";

for (const mode of ["quiz","words","matching","arena"]) test(`game ${mode} completes, grades answers and restarts`, async ({page}) => {
  const errors:string[]=[];
  page.on("pageerror", error=>errors.push(error.message));
  const game=readyGames.find(item=>item.id==="nature")!.game;
  await page.goto(`/games/play?id=nature&mode=${mode}`);
  await page.getByRole("button",{name:"Ойынды бастау",exact:true}).click();
  if (mode==="matching") {
    for(const item of game.items) {
      await page.getByRole("button",{name:item.prompt,exact:true}).click();
      await page.getByRole("button",{name:item.answer,exact:true}).click();
    }
  } else {
    for(let i=0;i<game.items.length;i++) {
      const prompt=await page.getByRole("heading",{level:2}).innerText();
      const answer=game.items.find(item=>item.prompt===prompt)!.answer;
      if(mode==="quiz") await page.getByRole("button",{name:answer,exact:true}).click();
      else {
        await page.getByLabel("Жауабыңыз",{exact:true}).fill(` ${answer.toUpperCase()} `);
        await page.getByRole("button",{name:"Жауап беру",exact:true}).click();
        await expect(page.getByRole("button",{name:"Жауап беру",exact:true})).toBeDisabled();
      }
      await expect(page.getByRole("status")).toContainText("Дұрыс! +100");
      await page.getByRole("button",{name:"Жалғастыру",exact:true}).click();
    }
  }
  await expect(page.getByRole("heading",{name:"Ойын аяқталды!",exact:true})).toBeVisible();
  if(mode==="arena") await expect(page.getByRole("status")).toContainText("Тең ойын");
  else await expect(page.getByRole("status")).toContainText("600 / 600");
  await page.getByRole("button",{name:"Қайта бастау",exact:true}).click();
  await expect(page.getByRole("button",{name:"Ойынды бастау",exact:true})).toBeVisible();
  expect(errors).toEqual([]);
});

test("game builder validates, previews after reload and requires authentication to save", async ({page})=>{
  await page.goto("/games/create");
  await page.getByLabel("Ойын атауы",{exact:true}).fill("Менің ойыным");
  await page.getByLabel("Сұрақ / сипаттама",{exact:false}).nth(0).fill("Екі қосу екі");
  await page.getByLabel("Жауап",{exact:true}).nth(0).fill("4");
  await page.getByLabel("Сұрақ / сипаттама",{exact:false}).nth(1).fill("Үш қосу үш");
  await page.getByLabel("Жауап",{exact:true}).nth(1).fill("4");
  await page.getByRole("button",{name:"Ойнап тексеру",exact:true}).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("қайталанбауы");
  await page.getByLabel("Жауап",{exact:true}).nth(1).fill("6");
  await page.getByRole("button",{name:"Сақтау",exact:true}).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("аккаунтқа кіріңіз");
  await page.getByRole("button",{name:"Ойнап тексеру",exact:true}).click();
  await expect(page).toHaveURL(/id=preview/);
  await page.reload();
  await expect(page.getByRole("heading",{name:"Менің ойыным",exact:true})).toBeVisible();
  for(const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test("arena timeout gives no points and allows continuing", async({page})=>{
  await page.clock.install();
  await page.goto("/arena");
  await page.getByRole("button",{name:"Ойынды бастау",exact:true}).click();
  await page.clock.fastForward(31_000);
  await expect(page.getByRole("status")).toContainText("Жауап есептелмеді");
  await expect(page.getByRole("timer")).toHaveText("0 сек");
  await page.getByRole("button",{name:"Жалғастыру",exact:true}).click();
  await expect(page.getByRole("timer")).toHaveText("30 сек");
});


test("existing public game URLs remain available without sign-in", async ({ page, request }) => {
  const words = await request.post("/api/games/words", { data: { type: "vowels-consonants", grade: 1, category: "??????", count: 5, exclude: [] } });
  expect(words.status()).toBe(200);
  expect((await words.json()).words).toHaveLength(5);
  await page.goto("/games/vowels-consonants?count=5");
  await expect(page.getByRole("group")).toBeVisible();
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.goto("/games/play/00000000-0000-4000-8000-000000000001");
  await expect(page).not.toHaveURL(/\/login/);
  expect((await request.get("/api/games/public/invalid")).status()).toBe(400);
});
