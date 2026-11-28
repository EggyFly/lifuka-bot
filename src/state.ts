import { hash } from "crypto";
import Schema from "schemastery";

interface IRenderTask {
    task_id: string,
    html: string
}

const RenderTask: Schema<IRenderTask> = Schema.object({
    task_id: Schema.string(),
    html: Schema.string()
});

let render_tasks = Schema.array(RenderTask)();

export const render_task = {
    push(html: string, prefix?: string) {
        const task_id = `${prefix}${hash("sha512", `lifuka-bot|RenderTask|RD:${Date.now()}`)}`
        render_tasks.push( RenderTask({ task_id, html }) );
        return task_id;
    },
    fetch(task_id: string) {
        const searched_tasks = render_tasks.filter((v) => v.task_id == task_id);
        if(searched_tasks.length == 0) return null;
        const task = searched_tasks[0]; // 一般只有一个，遂只拿[0]
        render_tasks.filter((v) => v != task); // 拿到后接着删掉这个task项
        return task.html;
    }
}