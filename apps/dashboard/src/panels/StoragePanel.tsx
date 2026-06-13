import { FormEvent } from "react";
import { UploadCloud } from "lucide-react";
import type { StorageBucket, StorageObject } from "@lingbase/shared";
import type { Panel } from "../types";
import { EmptyState } from "../components/ui/EmptyState";
import { SecondaryPageHeader } from "../components/ui/SecondaryPageHeader";
import { buildUploadCurl } from "../utils";

export function StoragePanel(props: {
  bucketName: string;
  objectPath: string;
  setBucketName: (value: string) => void;
  setObjectPath: (value: string) => void;
  buckets: StorageBucket[];
  objects: StorageObject[];
  uploadUrl: string;
  uploadHeaders: Record<string, string>;
  downloadUrl: string;
  copyText: (value: string) => Promise<void>;
  handleCreateBucket: (event?: FormEvent<HTMLFormElement>) => void;
  handleCreateUploadUrl: () => void;
  handleConfirmUpload: () => void;
  handleDownloadUrl: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const storageDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;
  const uploadCurl = buildUploadCurl(props.uploadUrl, props.uploadHeaders);
  const hasBucket = props.buckets.some((bucket) => bucket.name === props.bucketName);
  const hasUploadUrl = Boolean(props.uploadUrl);
  const hasDownloadUrl = Boolean(props.downloadUrl);

  return (
    <section className="secondary-page storage-page">
      <SecondaryPageHeader
        eyebrow="文件上传"
        title="跑通上传和下载链路"
        description="文件上传要先创建文件空间，再生成一次性上传链接。上传完成后确认对象记录，最后生成下载链接交给前端使用。"
        icon={UploadCloud}
        statusItems={[
          {
            label: "项目",
            value: props.hasProject ? "已选择" : "待选择",
            detail: props.hasProject ? "文件会归属当前项目" : "先创建或选择项目",
            tone: props.hasProject ? "ready" : "pending"
          },
          {
            label: "文件空间",
            value: hasBucket ? "已创建" : "待创建",
            detail: props.bucketName,
            tone: hasBucket ? "ready" : "pending"
          },
          {
            label: "下载验证",
            value: hasDownloadUrl ? "已生成" : "待生成",
            detail: hasUploadUrl ? "上传链接已准备" : "先生成上传链接",
            tone: hasDownloadUrl ? "ready" : hasUploadUrl ? "info" : "pending"
          }
        ]}
        actions={
          <>
            <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("storageGoal")}>
              打开任务流
            </button>
            <button type="button" disabled={storageDisabled || !hasBucket || !props.objectPath} onClick={props.handleCreateUploadUrl}>
              生成上传链接
            </button>
          </>
        }
      />

      <div className="secondary-grid">
      <section className="panel secondary-tool-panel">
        <div className="panel-heading">
          <div>
            <p>上传路径</p>
            <h2>文件空间和对象路径</h2>
          </div>
          <UploadCloud size={20} />
        </div>
        <p className="secondary-panel-copy">
          用一个真实路径完成上传验证。生产环境需要连接可用数据库和对象存储，否则文件桶创建会被拦截。
        </p>
        <form onSubmit={props.handleCreateBucket} className="secondary-form-stack">
          <label>
            <span>文件空间</span>
            <input value={props.bucketName} onChange={(event) => props.setBucketName(event.target.value)} />
          </label>
          <label>
            <span>对象路径</span>
            <input value={props.objectPath} onChange={(event) => props.setObjectPath(event.target.value)} />
          </label>
          <div className="button-row">
            <button type="submit" disabled={storageDisabled || hasBucket}>创建文件空间</button>
            <button type="button" disabled={storageDisabled || !hasBucket} onClick={props.handleCreateUploadUrl}>生成上传链接</button>
            <button type="button" className="secondary" disabled={storageDisabled || !hasUploadUrl} onClick={props.handleConfirmUpload}>确认上传</button>
            <button type="button" className="secondary" disabled={storageDisabled || !props.objects.some((object) => object.path === props.objectPath)} onClick={props.handleDownloadUrl}>生成下载链接</button>
          </div>
        </form>
        {!props.hasProject ? (
          <EmptyState
            text="先创建或选择项目，再使用文件存储。文件存储用于客户上传图片、合同、资料和附件。"
            actionLabel="去创建项目"
            onAction={() => props.setActivePanel("quickstart")}
            disabled={props.disabled}
          />
        ) : null}
        {props.hasProject && !props.hasRuntimeKey ? (
          <EmptyState
            text="先验证项目 API 密钥，再创建上传链接和下载链接。"
            actionLabel="验证密钥"
            onAction={() => props.setActivePanel("keys")}
            disabled={props.disabled}
          />
        ) : null}
        {props.uploadUrl ? (
          <div className="stack">
            <pre className="prompt-output">{uploadCurl}</pre>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.uploadUrl)}>复制上传链接</button>
          </div>
        ) : null}
        {props.downloadUrl ? (
          <div className="stack">
            <pre className="prompt-output">{props.downloadUrl}</pre>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.downloadUrl)}>复制下载链接</button>
          </div>
        ) : null}
      </section>
      <section className="panel secondary-list-panel">
        <div className="panel-heading">
          <div>
            <p>文件记录</p>
            <h2>{props.buckets.length} 个空间，{props.objects.length} 个对象</h2>
          </div>
        </div>
        <div className="stack">
          {props.buckets.length === 0 ? (
            <EmptyState
              text="还没有文件桶。"
              hint="先创建一个 private bucket，再生成上传链接测试文件上传。文件存储用于客户上传图片、合同、资料和附件。"
              actionLabel="创建第一个文件桶"
              onAction={() => document.querySelector<HTMLInputElement>('input[value]')?.focus()}
              disabled={props.disabled}
            />
          ) : null}
          {props.buckets.map((bucket) => (
            <article key={bucket.id} className="project-item">
              <div>
                <strong>{bucket.name}</strong>
                <span>{bucket.id}</span>
              </div>
              <em>{bucket.visibility}</em>
            </article>
          ))}
          {props.objects.map((object) => (
            <article key={object.id} className="project-item">
              <div>
                <strong>{object.path}</strong>
                <span>{object.size} bytes</span>
              </div>
              <em>{object.contentType || "file"}</em>
            </article>
          ))}
        </div>
      </section>
      </div>
    </section>
  );
}
