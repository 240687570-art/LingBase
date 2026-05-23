import * as tencentcloud from "tencentcloud-sdk-nodejs";
import type { ClientConfig } from "tencentcloud-sdk-nodejs/tencentcloud/common/interface";
import type {
  SendSmsRequest,
  SendSmsResponse,
  SendStatus
} from "tencentcloud-sdk-nodejs/tencentcloud/services/sms/v20210111/sms_models";
import type { ApiConfig } from "./config.js";
import { maskPhoneNumber, normalizeSmsPhoneNumber } from "./phone-number.js";

export { normalizeSmsPhoneNumber } from "./phone-number.js";

export interface SmsMessageInput {
  phoneNumber: string;
  templateParams?: string[];
  sessionContext?: string;
}

export interface SmsSendStatus {
  phoneNumber?: string;
  serialNo?: string;
  code?: string;
  message?: string;
  fee?: number;
}

export interface SmsSendResult {
  ok: boolean;
  requestId?: string;
  statuses: SmsSendStatus[];
}

export interface SmsProvider {
  isConfigured(): boolean;
  sendTemplate(input: SmsMessageInput): Promise<SmsSendResult>;
}

interface SmsProviderLogger {
  info?(bindings: Record<string, unknown>, message: string): void;
  warn?(bindings: Record<string, unknown>, message: string): void;
}

type TencentSmsClient = {
  SendSms(request: SendSmsRequest): Promise<SendSmsResponse>;
};

type TencentSmsClientFactory = (config: ApiConfig) => TencentSmsClient;

const createDefaultTencentSmsClient: TencentSmsClientFactory = (config) => {
  const SmsClient = tencentcloud.sms.v20210111.Client;
  const clientConfig: ClientConfig = {
    credential: {
      secretId: config.tencentCloudSecretId,
      secretKey: config.tencentCloudSecretKey
    },
    region: config.tencentSmsRegion,
    profile: {
      httpProfile: {
        endpoint: config.tencentSmsEndpoint,
        reqMethod: "POST",
        reqTimeout: config.tencentSmsTimeoutSeconds
      }
    }
  };

  return new SmsClient(clientConfig);
};

class NoopSmsProvider implements SmsProvider {
  isConfigured(): boolean {
    return false;
  }

  async sendTemplate(): Promise<SmsSendResult> {
    return {
      ok: false,
      statuses: [
        {
          code: "SmsProviderNotConfigured",
          message: "SMS provider is not configured."
        }
      ]
    };
  }
}

export class TencentCloudSmsProvider implements SmsProvider {
  private readonly client: TencentSmsClient;

  constructor(
    private readonly config: ApiConfig,
    private readonly logger: SmsProviderLogger,
    clientFactory: TencentSmsClientFactory = createDefaultTencentSmsClient
  ) {
    this.client = clientFactory(config);
  }

  isConfigured(): boolean {
    return Boolean(
      this.config.tencentCloudSecretId &&
        this.config.tencentCloudSecretKey &&
        this.config.tencentSmsSdkAppId &&
        this.config.tencentSmsSignName &&
        this.config.tencentSmsTemplateId
    );
  }

  async sendTemplate(input: SmsMessageInput): Promise<SmsSendResult> {
    if (!this.isConfigured()) {
      this.logger.warn?.(
        { phoneNumber: maskPhoneNumber(input.phoneNumber) },
        "Tencent Cloud SMS provider is not configured."
      );
      return {
        ok: false,
        statuses: [
          {
            code: "TencentSmsNotConfigured",
            message: "Tencent Cloud SMS provider is not configured."
          }
        ]
      };
    }

    const phoneNumber = normalizeSmsPhoneNumber(input.phoneNumber);
    const response = await this.client.SendSms({
      PhoneNumberSet: [phoneNumber],
      SmsSdkAppId: this.config.tencentSmsSdkAppId!,
      SignName: this.config.tencentSmsSignName,
      TemplateId: this.config.tencentSmsTemplateId!,
      TemplateParamSet: input.templateParams ?? [],
      SessionContext: input.sessionContext
    });
    const statuses = (response.SendStatusSet ?? []).map(mapTencentSendStatus);
    const ok = statuses.length > 0 && statuses.every((status) => status.code === "Ok");

    if (!ok) {
      this.logger.warn?.(
        {
          phoneNumber: maskPhoneNumber(phoneNumber),
          requestId: response.RequestId,
          statuses: statuses.map((status) => ({
            code: status.code,
            message: status.message,
            serialNo: status.serialNo
          }))
        },
        "Tencent Cloud SMS delivery returned non-success status."
      );
    }

    return {
      ok,
      requestId: response.RequestId,
      statuses
    };
  }
}

export function createSmsProvider(config: ApiConfig, logger: SmsProviderLogger): SmsProvider {
  if (config.smsProvider === "tencent-cloud") {
    return new TencentCloudSmsProvider(config, logger);
  }

  return new NoopSmsProvider();
}

function mapTencentSendStatus(status: SendStatus): SmsSendStatus {
  return {
    phoneNumber: status.PhoneNumber,
    serialNo: status.SerialNo,
    code: status.Code,
    message: status.Message,
    fee: status.Fee
  };
}
