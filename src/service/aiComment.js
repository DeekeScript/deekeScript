let Common = require('../dy/Common');

let AiComment = {
    isEnabled() {
        return !!Storage.getBoolean('setting_ai_hot_comment_switch');
    },

    getConfig() {
        return {
            url: (Storage.get('setting_ai_comment_url') || '').trim(),
            key: (Storage.get('setting_ai_comment_key') || '').trim(),
            model: (Storage.get('setting_ai_comment_model') || '').trim(),
            prompt: (Storage.get('setting_ai_comment_prompt') || '').trim(),
        };
    },

    stripContextLines(prompt) {
        return String(prompt || '')
            .replace(/\n?视频作者：.*$/gm, '')
            .replace(/\n?视频内容：.*$/gm, '')
            .replace(/\n?对方评论：.*$/gm, '')
            .replace(/\n?前三条评论：[\s\S]*$/m, '')
            .replace(/\n?标题：.*$/gm, '')
            .replace(/\n?热评\d+：.*$/gm, '')
            .replace(/\{nickname\}/g, '')
            .replace(/\{desc\}/g, '')
            .replace(/\{comment\}/g, '')
            .replace(/\{comments\}/g, '')
            .replace(/\{title\}/g, '')
            .replace(/\{hot1\}/g, '')
            .replace(/\{hot2\}/g, '')
            .replace(/\{hot3\}/g, '')
            .trim();
    },

    getRequirement(prompt) {
        let instruction = this.stripContextLines(prompt);
        instruction = instruction.replace(/^要求[:：]\s*/, '');
        if (!instruction) {
            instruction = '根据标题和热评的意思，重写一条自然口语化的新评论，20字以内。不要复述原文，不要把几条评论拼在一起，不要带引号，不要解释。';
        }
        return instruction;
    },

    buildHotPrompt(prompt, ctx) {
        ctx = ctx || {};
        let comments = ctx.hotComments || [];
        let lines = ['标题：' + (ctx.title || ctx.desc || '')];
        for (let i = 0; i < comments.length && i < 3; i++) {
            lines.push('热评' + (i + 1) + '：' + (comments[i] || ''));
        }
        lines.push('要求：' + this.getRequirement(prompt));
        return lines.join('\n');
    },

    buildUrl(url) {
        url = String(url || '').replace(/\/$/, '');
        if (!url) {
            return '';
        }
        if (url.indexOf('/chat/completions') !== -1) {
            return url;
        }
        return url + '/chat/completions';
    },

    parseContent(raw) {
        if (!raw) {
            return '';
        }
        try {
            let text = typeof raw === 'string' ? raw : String(raw);
            let data = JSON.parse(text);
            if (data && data.error) {
                Common.log('AI接口返回错误', data.error.message || data.error);
                return '';
            }
            let message = data && data.choices && data.choices[0] && data.choices[0].message
                ? data.choices[0].message
                : null;
            let content = '';
            if (message) {
                if (typeof message.content === 'string') {
                    content = message.content;
                } else if (message.content && message.content.length) {
                    content = message.content.map((part) => {
                        return typeof part === 'string' ? part : (part.text || '');
                    }).join('');
                }
            }
            content = String(content || '').trim();
            content = content.replace(/^["'“”]+|["'“”]+$/g, '');
            return content;
        } catch (e) {
            Common.log('AI评论结果解析失败', e, raw);
            return '';
        }
    },

    /**
     * @param {{desc?: string, title?: string, hotComments?: string[]}} ctx
     * @returns {string}
     */
    generate(ctx) {
        let cfg = this.getConfig();
        if (!cfg.url || !cfg.key || !cfg.model || !cfg.prompt) {
            Common.log('AI评论配置不完整，请在设置页填写接口、Key、模型和提示词');
            return '';
        }

        let url = this.buildUrl(cfg.url);
        let hotPrompt = this.buildHotPrompt(cfg.prompt, ctx);
        Common.log('开始生成AI热评', cfg.model, url);
        Common.log('热评请求内容', hotPrompt);
        try {
            Http.setTimeout(15, 60, 30);
            let raw = Http.post(url, {
                model: cfg.model,
                messages: [
                    { role: 'user', content: hotPrompt },
                ],
                temperature: 0.8,
                max_tokens: 128,
                stream: false,
                thinking: { type: 'disabled' },
            }, {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + cfg.key,
            });
            if (!raw) {
                Common.log('AI接口无返回');
                return '';
            }
            let content = this.parseContent(raw);
            Common.log('AI热评结果', content);
            return content;
        } catch (e) {
            Common.log('AI热评生成失败', e, e.message);
            return '';
        }
    },
};

module.exports = AiComment;
