import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

/**
 * YAML 配置加载器
 * 支持环境变量替换: ${ENV_VAR} 或 ${ENV_VAR:default_value}
 */
export class YamlConfigLoader {
  /**
   * 加载 YAML 配置文件
   * @param configPath 配置文件路径（相对于项目根目录）
   * @returns 解析后的配置对象
   */
  static load(configPath: string = 'config.yaml'): any {
    const fullPath = path.resolve(process.cwd(), configPath);

    // 检查文件是否存在
    if (!fs.existsSync(fullPath)) {
      console.warn(`配置文件不存在: ${fullPath}`);
      console.warn('将使用环境变量和默认值');
      return {};
    }

    try {
      // 读取 YAML 文件
      const fileContent = fs.readFileSync(fullPath, 'utf8');

      // 替换环境变量
      const processedContent = this.replaceEnvVariables(fileContent);

      // 解析 YAML
      const config = yaml.load(processedContent) as any;

      return config || {};
    } catch (error) {
      console.error(`加载配置文件失败: ${fullPath}`, error);
      throw error;
    }
  }

  /**
   * 替换字符串中的环境变量
   * 支持格式:
   * - ${ENV_VAR} - 必须存在的环境变量
   * - ${ENV_VAR:default} - 带默认值的环境变量
   */
  private static replaceEnvVariables(content: string): string {
    return content.replace(/\$\{([^}:]+)(?::([^}]*))?\}/g, (match, envVar, defaultValue) => {
      const value = process.env[envVar];

      if (value !== undefined) {
        return value;
      }

      if (defaultValue !== undefined) {
        return defaultValue;
      }

      // 如果没有默认值且环境变量不存在，保持原样
      return match;
    });
  }

  /**
   * 深度合并配置对象
   * @param target 目标对象
   * @param source 源对象
   */
  static merge(target: any, source: any): any {
    if (!source) return target;
    if (!target) return source;

    const result = { ...target };

    for (const key in source) {
      if (source.hasOwnProperty(key)) {
        if (
          typeof source[key] === 'object' &&
          source[key] !== null &&
          !Array.isArray(source[key])
        ) {
          result[key] = this.merge(result[key] || {}, source[key]);
        } else {
          result[key] = source[key];
        }
      }
    }

    return result;
  }

  /**
   * 验证必需的配置项
   * @param config 配置对象
   * @param requiredPaths 必需的配置路径数组，如 ['database.type', 'server.port']
   */
  static validate(config: any, requiredPaths: string[]): void {
    const missing: string[] = [];

    for (const path of requiredPaths) {
      if (!this.getNestedValue(config, path)) {
        missing.push(path);
      }
    }

    if (missing.length > 0) {
      throw new Error(`缺少必需的配置项: ${missing.join(', ')}`);
    }
  }

  /**
   * 获取嵌套对象的值
   * @param obj 对象
   * @param path 路径，如 'database.supabase.url'
   */
  private static getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }
}
