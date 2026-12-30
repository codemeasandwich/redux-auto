
const ValidateDatetime = /^\d\d\d\d-(0?[1-9]|1[0-2])-(0?[1-9]|[12][0-9]|3[01])T(00|[0-9]|1[0-9]|2[0-3]):([0-9]|[0-5][0-9]):([0-9]|[0-5][0-9]).([0-9][0-9][0-9])Z$/

function eachRecursive(obj){
    if (obj === null || typeof obj !== "object") return obj
    if (Array.isArray(obj)) return obj.map(eachRecursive)
    const updatedObj = {}
    for (const k in obj){
      if(Array.isArray(obj[k]))
          updatedObj[k] = obj[k].map(eachRecursive)
      else if (typeof obj[k] === "object" && obj[k] !== null)
            updatedObj[k] = eachRecursive(obj[k]);
        else if (typeof obj[k] === "string")
            updatedObj[k] = ValidateDatetime.test(obj[k]) ? new Date(obj[k]) : obj[k]
        else
            updatedObj[k] = obj[k]
    }
    return updatedObj
}

function readBody(response) {
  if (typeof response.text === "function") {
    return Promise.resolve().then(() => response.text()).then(text => {
      if (!text.trim()) return text
      const headers = response.headers
      const type = headers && typeof headers.get === "function" && headers.get("content-type")
      if (/[/+]json\b/i.test(type) || /^\s*[\[{]/.test(text)) return JSON.parse(text)
      return text
    })
  }

  // Some fetch adapters only implement json() and throw synchronously.
  try {
    return Promise.resolve(response.json())
  } catch (error) {
    return Promise.resolve(response)
  }
}

export default function (response) {
  if (!response || (typeof response.text !== "function" && typeof response.json !== "function")) {
    return false
  }

  return readBody(response).then(result => {
    if (result === response) return response
    if (result && result.errors) {
      throw result.errors.length === 1 ? result.errors[0] : result.errors
    }
    if (result && result.errorMessage && result.errorType) throw result
    if (response.ok === false) throw response
    if (result && Object.keys(result).length === 1 && typeof result.data === "object") {
      return result.data
    }
    return eachRecursive(result)
  })
}
