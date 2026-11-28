import { Context, h, Schema } from 'koishi'
import { do_resolve } from "./notice";
import { readFileSync } from 'fs';
import "@koishijs/plugin-server";
import { join as pathJoin } from 'path';
import mime from "mime";

const plugin_root = import.meta.dirname || __dirname; // 在koishi日志看到这条不用管

export const name = 'lifuka-bot';
export const inject = ["server"];

export interface Config {
    notice_url: string
}

export const Config: Schema<Config> = Schema.object({
    notice_url: Schema.string().description("获取公告的地址，默认即可。").default("https://u5.update.netease.com/game_notice/other_channel.txt")
})

export function apply(ctx: Context, config: Config){
    // assets server
    ctx.server.get(/^\/lfkbot-assets\/(.*)/, async (router, next) => {
        const throwErr = (code: number, msg: string) => {
            router.status = code;
            router.body = JSON.stringify({ code, msg });
        }; // @koishijs/plugin-server（准确来说是@cordisjs/plugin-server）的server非404报错，干脆全404（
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
    ctx.command("notice").action(async (_) => {
        return h("quote", { id: _.session?.messageId }) + JSON.stringify(do_resolve(await (await fetch(config.notice_url)).json()))
    });
}
