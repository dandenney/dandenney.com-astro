declare module "rich-input" {
  export interface RichInputKeywordToken {
    type: "keyword";
    raw: string;
    start: number;
    end: number;
    operator: string | null;
    keyword: string;
    keywordLower: string;
    rawValue: string;
    innerValue: string;
    quoted: boolean;
    isClosed: boolean;
  }

  export interface RichInputTextToken {
    type: "text";
    raw: string;
    start: number;
    end: number;
    operator?: string;
  }

  export interface RichInputCombinatorToken {
    type: "combinator";
    combinator: string;
    raw: string;
    start: number;
    end: number;
  }

  export interface RichInputDelimiterToken {
    type: "delimiter";
    delimiter: string;
    role: "open" | "close";
    pair: string;
    raw: string;
    start: number;
    end: number;
  }

  export interface RichInputWhitespaceToken {
    type: "whitespace";
    raw: string;
    start: number;
    end: number;
  }

  export type RichInputToken =
    | RichInputKeywordToken
    | RichInputTextToken
    | RichInputCombinatorToken
    | RichInputDelimiterToken
    | RichInputWhitespaceToken;

  export class RichInput extends HTMLElement {
    value: string;
    placeholder: string;
    operators: string[];
    combinators: string[];
    delimiters: string[];
    focus(options?: FocusOptions): void;
  }

  export function parseSearchTokens(
    inputStr: string,
    operators?: string | string[],
    combinators?: string | string[],
    delimiters?: string | string[],
  ): RichInputToken[];

  export default RichInput;
}

declare namespace astroHTML.JSX {
  interface IntrinsicElements {
    "rich-input": HTMLAttributes & {
      name?: string;
      value?: string;
      placeholder?: string;
      operators?: string;
      combinators?: string;
      delimiters?: string;
      disabled?: boolean;
      "aria-controls"?: string;
      "aria-keyshortcuts"?: string;
      "aria-label"?: string;
      "aria-labelledby"?: string;
    };
    datalist: HTMLAttributes & {
      label?: string;
    };
  }
}
