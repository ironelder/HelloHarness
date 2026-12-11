import { resolveInside } from "./path-guard.ts";
import type { Tool, ToolArgs } from "./ollama.ts";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

export async function readFileTool(root: string, args: ToolArgs): Promise<string> {
    const requested = args.path;
    if (requested === undefined) return `읽을 파일 경로(path)가 없어요`
    const target = resolveInside(root, requested);
    if (target === null) return `작업 폴더 밖 경로는 읽을 수 없어요: ${requested}`;
    const readData = await readFile(target, 'utf8');
    return readData;
}

export async function listFilesTool(root: string, args: ToolArgs): Promise<string> {
    const files = await listAllFiles(root);
    if (files.length === 0) return '작업 폴더에 파일이 없어요';
    return files.join('\n');
}

async function listAllFiles(root: string): Promise<string[]> {
    const names = await readdir(root, { recursive: true });
    const files: string[] = [];
    for (const name of names) {
        const info = await stat(path.join(root, name));
        if (info.isFile()) files.push(name);
    }
    return files.sort();
}

export async function searchTool(root: string, args: ToolArgs): Promise<string> {
    const query = args.query;
    if (query === undefined) return '찾을 글자(query)가 없어요';
    const words = query.split(' ').filter((value) => value !== '');
    if (words.length === 0) return '찾을 글자(query)가 없어요';
    const hits: string[] = [];
    for (const file of await listAllFiles(root)) {
        const text = await readFile(path.join(root, file), 'utf8');
        text.split('\n').forEach((line, index) => {
            if (words.every(w => line.includes(w))) hits.push(`${file}:${index + 1}: ${line.slice(0, MAX_LINE)}`);
        });
    }
    if (hits.length === 0) return `찾지 못했어요: ${query}`;
    return limitHits(hits, MAX_HITS).join('\n');
}

const MAX_HITS = 20;
const MAX_LINE = 200;

export function limitHits(hits: string[], max: number): string[] {
    if (hits.length <= max) return hits;
    const shown = hits.slice(0, max);
    shown.push(`... ${hits.length - shown.length}줄 더 있어요`);
    return shown;
}

export const READ_FILE_TOOL: Tool = {
    "type": "function",
    "function": {
        "name": "read_file",
        "description": "작업 폴더 안의 텍스트 파일을 읽어 내용을 돌려준다",
        "parameters": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "작업 폴더 기준 상대 경로"
                }
            },
            "required": [
                "path"
            ]
        }
    }
}

export const LIST_FILES_TOOL: Tool = {
    "type": "function",
    "function": {
        "name": "list_files",
        "description": "작업 폴더 안의 모든 파일 경로를 돌려준다",
        "parameters": {
            "type": "object",
            "properties": {
            }
        }
    }
}

export const SEARCH_TOOL: Tool = {
    "type": "function",
    "function": {
        "name": "search",
        "description": '작업 폴더의 모든 파일에서 글자를 찾아 "파일:줄: 내용" 목록을 돌려준다',
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "찾을 글자. 짧은 낱말 하나"
                }
            },
            "required": [
                "query"
            ]
        }
    }
}

export interface ToolEntry {
    definition: Tool,
    run: (root: string, args: ToolArgs) => Promise<string>
}

export const TOOLS: Record<string, ToolEntry> = {
    read_file: { definition: READ_FILE_TOOL, run: readFileTool },
    list_files: { definition: LIST_FILES_TOOL, run: listFilesTool },
    search: { definition: SEARCH_TOOL, run: searchTool }
}

export async function runTool(root: string, name: string, args: ToolArgs): Promise<string> {
    const entry = TOOLS[name];
    if (entry === undefined) return `없는 도구예요: ${name}`;
    return entry.run(root, args);
}