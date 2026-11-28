import { Context, h, Schema } from 'koishi'
import { readFileSync } from 'fs';
import "@koishijs/plugin-server";
import "koishi-plugin-puppeteer";
import { join as pathJoin } from 'path';
import mime from "mime";
import { do_resolve } from "./notice";
import { getNoticeRenderSource } from "./render";
import { render_task } from "./state";

const plugin_root = import.meta.dirname || __dirname; // 在koishi日志看到这条不用管

export const name = 'lifuka-bot';
export const inject = ["server", "puppeteer"];

export interface Config {
    notice_url: string
}

export const Config: Schema<Config> = Schema.object({
    notice_url: Schema.string().description("获取公告的地址，默认即可。").default("https://u5.update.netease.com/game_notice/other_channel.txt")
})

export function apply(ctx: Context, config: Config){
    // server
    ctx.server.get(/^\/lfkbot-assets\/(.*)/, async (router) => {
        const throwErr = (code: number, msg: string) => {
            router.status = code;
            router.body = JSON.stringify({ code, msg });
        };
        const assets_dir_prefix = pathJoin(plugin_root, "..", "assets");
        const url = router.request.url.replace("/lfkbot-assets", "");
        if (url == "/debug") {
            router.body = `hello from lifuka uwu\n\n\n--debug--\nrouter: ${JSON.stringify(router)}\nurl (parsed): ${url}\nplugin_root_dir: ${plugin_root}`;
            return
        }
        const localpath = pathJoin(assets_dir_prefix, url);
        if (!localpath.startsWith(assets_dir_prefix)) throwErr(403, "illegal access!!");
        try {
            router.type = mime.getType(localpath) || "application/octet-stream";
            router.body = readFileSync(localpath);
        } catch (e: any) {
            if (e.code == "ENOENT") {
                throwErr(404, "lifuka cant find this file!! TvT");
            } else if (e.code == "EACCES" || e.code == "EPERM") {
                throwErr(403, "Permission denied");
            } else {
                throwErr(500, `failed to read file: ${JSON.stringify(e)}`);
            }
        }
    });
    ctx.server.get("/lfkbot-render", (router) => {
        const taskid = router.query["task"]?.toString();
        if (!taskid) {
            router.status = 400;
            router.body = "no task given";
        } else {
            const task_html = render_task.fetch(taskid);
            if (task_html) {
                router.type = "text/html";
                router.body = task_html;
            } else {
                router.status = 404;
                router.body = "task not found";
            }
        }
    })

    ctx.command("notice").action(async (_) => {
        _.session?.send(h("quote", { id: _.session?.messageId }) + "丽芙卡正在寻找群公告，稍等一下哦~")
        // TODO: error handler
        const notice_obj = do_resolve(await (await fetch(config.notice_url)).json());
        const rtask = render_task.push(getNoticeRenderSource(notice_obj), "lfk-notice");
        const rpage = await ctx.puppeteer.page();
	await rpage.setViewport({ width: 1920, height: 1080 });
        await rpage.goto(ctx.server.selfUrl + "/lfkbot-render?task=" + rtask, { waitUntil: "networkidle0" });
	// wait ready
	await rpage.evaluate(async () => {
            await document.fonts.ready;
	});
	await new Promise(r => setTimeout(r, 1000));
	const page_height = await rpage.evaluate(() => document.documentElement.scrollHeight);
	await new Promise(r => setTimeout(r, 1000));
	await rpage.setViewport({ width: 1920, height: page_height });
        const notice_image = await rpage.screenshot();
        await rpage.close();
        return h("quote", { id: _.session?.messageId }) + h.image(notice_image, "image/png").toString();
    });
}
